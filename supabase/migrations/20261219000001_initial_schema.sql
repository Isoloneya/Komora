-- ============================================================================
-- Komora — Початкова схема бази даних (AC-04, AC-05, AC-06)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Профілі користувачів (синхронізуються з auth.users для відображення учасників)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 1. Домогосподарства
CREATE TABLE public.households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Учасники домогосподарства (AC-04, AC-12)
CREATE TABLE public.household_members (
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (household_id, user_id)
);

CREATE INDEX idx_household_members_user ON public.household_members(user_id);

-- 3. Запрошення за випадковим токеном з обмеженим строком дії (AC-04, AC-11)
CREATE TABLE public.invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invites_token ON public.invites(token);
CREATE INDEX idx_invites_household ON public.invites(household_id);

-- 4. Списки покупок
CREATE TABLE public.lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lists_household ON public.lists(household_id);

-- 5. Товари у списку покупок (каскадне видалення при видаленні списку, AC-04)
CREATE TABLE public.list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id UUID NOT NULL REFERENCES public.lists(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  quantity NUMERIC(12, 3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'шт' CHECK (unit IN ('шт', 'кг', 'г', 'л', 'мл', 'пачка')),
  category TEXT NOT NULL DEFAULT 'Інше' CHECK (char_length(trim(category)) BETWEEN 1 AND 40),
  checked BOOLEAN NOT NULL DEFAULT FALSE,
  checked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_list_items_list ON public.list_items(list_id);

-- 6. Запаси в коморі (AC-04, AC-05)
CREATE TABLE public.pantry_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  quantity NUMERIC(12, 3) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'шт' CHECK (unit IN ('шт', 'кг', 'г', 'л', 'мл', 'пачка')),
  expires_on DATE CHECK (expires_on IS NULL OR expires_on >= DATE '2000-01-01'),
  min_quantity NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (min_quantity >= 0),
  barcode TEXT CHECK (barcode IS NULL OR barcode ~ '^[0-9]{8}$|^[0-9]{13}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pantry_items_household ON public.pantry_items(household_id);
CREATE INDEX idx_pantry_items_expires_on ON public.pantry_items(expires_on) WHERE expires_on IS NOT NULL;

-- 7. Push-токени мобільного застосунку для щоденних сповіщень (AC-02, AC-03)
CREATE TABLE public.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, token)
);

-- Тригер оновлення updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_lists_updated_at
  BEFORE UPDATE ON public.lists
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_list_items_updated_at
  BEFORE UPDATE ON public.list_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_pantry_items_updated_at
  BEFORE UPDATE ON public.pantry_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================================================================
-- Автоматичне додавання до списку покупок при падінні запасу до мінімуму (AC-01)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.auto_replenish_pantry_item()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_list_id UUID;
  v_needed NUMERIC(12, 3);
BEGIN
  IF NEW.min_quantity > 0 AND NEW.quantity <= NEW.min_quantity THEN
    -- Якщо це UPDATE, спрацьовуємо коли запас щойно знизився або впав до порогу
    IF TG_OP = 'UPDATE' AND OLD.quantity <= OLD.min_quantity AND NEW.quantity >= OLD.quantity THEN
      RETURN NEW;
    END IF;

    -- Знаходимо перший список домогосподарства або створюємо «Поповнення запасів»
    SELECT id INTO v_list_id
    FROM public.lists
    WHERE household_id = NEW.household_id
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_list_id IS NULL THEN
      INSERT INTO public.lists (household_id, name)
      VALUES (NEW.household_id, 'Поповнення запасів')
      RETURNING id INTO v_list_id;
    END IF;

    -- Додаємо товар, якщо його ще немає серед некуплених у цьому списку
    IF NOT EXISTS (
      SELECT 1
      FROM public.list_items
      WHERE list_id = v_list_id
        AND lower(trim(name)) = lower(trim(NEW.name))
        AND checked = FALSE
    ) THEN
      v_needed := GREATEST(1, NEW.min_quantity - NEW.quantity);
      INSERT INTO public.list_items (list_id, name, quantity, unit, category)
      VALUES (v_list_id, NEW.name, v_needed, NEW.unit, 'Інше');
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pantry_auto_replenish
  AFTER INSERT OR UPDATE OF quantity, min_quantity ON public.pantry_items
  FOR EACH ROW EXECUTE FUNCTION public.auto_replenish_pantry_item();

-- ============================================================================
-- RPC-функції (AC-04, AC-06)
-- ============================================================================

-- Створення домогосподарства: автор стає власником (owner) в одній транзакції
CREATE OR REPLACE FUNCTION public.create_household(p_name TEXT)
RETURNS public.households
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_household public.households;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  INSERT INTO public.households (name, created_by)
  VALUES (trim(p_name), v_user_id)
  RETURNING * INTO v_household;

  INSERT INTO public.household_members (household_id, user_id, role)
  VALUES (v_household.id, v_user_id, 'owner');

  -- Створюємо стартовий список покупок
  INSERT INTO public.lists (household_id, name)
  VALUES (v_household.id, 'Основний список');

  RETURN v_household;
END;
$$;

-- Перенесення купленого товару зі списку в комору однією транзакцією (AC-04, AC-06)
CREATE OR REPLACE FUNCTION public.move_to_pantry(
  item_id UUID,
  expires_on DATE DEFAULT NULL
)
RETURNS public.pantry_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_item public.list_items;
  v_household_id UUID;
  v_pantry public.pantry_items;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  SELECT li.*, l.household_id
  INTO v_item.id, v_item.list_id, v_item.name, v_item.quantity, v_item.unit,
       v_item.category, v_item.checked, v_item.checked_by, v_item.created_at, v_item.updated_at,
       v_household_id
  FROM public.list_items li
  JOIN public.lists l ON l.id = li.list_id
  WHERE li.id = item_id
  FOR UPDATE;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'item_not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = v_household_id AND hm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'not_household_member';
  END IF;

  IF expires_on IS NOT NULL AND expires_on < DATE '2000-01-01' THEN
    RAISE EXCEPTION 'invalid_expiry_date';
  END IF;

  INSERT INTO public.pantry_items (household_id, name, quantity, unit, expires_on, min_quantity)
  VALUES (v_household_id, v_item.name, v_item.quantity, v_item.unit, expires_on, 0)
  RETURNING * INTO v_pantry;

  DELETE FROM public.list_items WHERE id = item_id;

  RETURN v_pantry;
END;
$$;

-- Приєднання до домогосподарства за токеном запрошення (AC-06, AC-11, AC-13)
CREATE OR REPLACE FUNCTION public.accept_invite(token TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_invite public.invites;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'permission denied';
  END IF;

  SELECT * INTO v_invite
  FROM public.invites i
  WHERE i.token = accept_invite.token
  FOR UPDATE;

  IF v_invite.id IS NULL THEN
    RAISE EXCEPTION 'invite_invalid';
  END IF;

  IF v_invite.expires_at < NOW() THEN
    RAISE EXCEPTION 'invite_expired';
  END IF;

  INSERT INTO public.household_members (household_id, user_id, role)
  VALUES (v_invite.household_id, v_user_id, 'member')
  ON CONFLICT (household_id, user_id) DO NOTHING;

  UPDATE public.invites
  SET used_at = COALESCE(used_at, NOW())
  WHERE id = v_invite.id;

  RETURN v_invite.household_id;
END;
$$;
