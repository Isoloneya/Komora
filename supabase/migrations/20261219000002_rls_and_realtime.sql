CREATE OR REPLACE FUNCTION public.is_household_member(p_household_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members
    WHERE household_id = p_household_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_household_owner(p_household_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members
    WHERE household_id = p_household_id
      AND user_id = auth.uid()
      AND role = 'owner'
  );
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pantry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own_or_co_members"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.household_members hm1
      JOIN public.household_members hm2 ON hm1.household_id = hm2.household_id
      WHERE hm1.user_id = auth.uid() AND hm2.user_id = public.profiles.id
    )
  );

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "households_select_member"
  ON public.households FOR SELECT
  USING (public.is_household_member(id));

CREATE POLICY "households_insert_authenticated"
  ON public.households FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "households_update_owner"
  ON public.households FOR UPDATE
  USING (public.is_household_owner(id))
  WITH CHECK (public.is_household_owner(id));

CREATE POLICY "households_delete_owner"
  ON public.households FOR DELETE
  USING (public.is_household_owner(id));

CREATE POLICY "household_members_select_member"
  ON public.household_members FOR SELECT
  USING (public.is_household_member(household_id));

CREATE POLICY "household_members_delete_owner"
  ON public.household_members FOR DELETE
  USING (public.is_household_owner(household_id) AND user_id <> auth.uid());

CREATE POLICY "invites_select_owner"
  ON public.invites FOR SELECT
  USING (public.is_household_owner(household_id));

CREATE POLICY "invites_insert_owner"
  ON public.invites FOR INSERT
  WITH CHECK (public.is_household_owner(household_id) AND created_by = auth.uid());

CREATE POLICY "invites_delete_owner"
  ON public.invites FOR DELETE
  USING (public.is_household_owner(household_id));

CREATE POLICY "lists_select_member"
  ON public.lists FOR SELECT
  USING (public.is_household_member(household_id));

CREATE POLICY "lists_insert_member"
  ON public.lists FOR INSERT
  WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "lists_update_member"
  ON public.lists FOR UPDATE
  USING (public.is_household_member(household_id))
  WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "lists_delete_owner"
  ON public.lists FOR DELETE
  USING (public.is_household_owner(household_id));

CREATE POLICY "list_items_select_member"
  ON public.list_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.lists l
      WHERE l.id = list_id AND public.is_household_member(l.household_id)
    )
  );

CREATE POLICY "list_items_insert_member"
  ON public.list_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.lists l
      WHERE l.id = list_id AND public.is_household_member(l.household_id)
    )
  );

CREATE POLICY "list_items_update_member"
  ON public.list_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.lists l
      WHERE l.id = list_id AND public.is_household_member(l.household_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.lists l
      WHERE l.id = list_id AND public.is_household_member(l.household_id)
    )
  );

CREATE POLICY "list_items_delete_member"
  ON public.list_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.lists l
      WHERE l.id = list_id AND public.is_household_member(l.household_id)
    )
  );

CREATE POLICY "pantry_items_select_member"
  ON public.pantry_items FOR SELECT
  USING (public.is_household_member(household_id));

CREATE POLICY "pantry_items_insert_member"
  ON public.pantry_items FOR INSERT
  WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "pantry_items_update_member"
  ON public.pantry_items FOR UPDATE
  USING (public.is_household_member(household_id))
  WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "pantry_items_delete_member"
  ON public.pantry_items FOR DELETE
  USING (public.is_household_member(household_id));

CREATE POLICY "push_tokens_own"
  ON public.push_tokens FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

ALTER TABLE public.list_items REPLICA IDENTITY FULL;
ALTER TABLE public.pantry_items REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.list_items;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.pantry_items;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
