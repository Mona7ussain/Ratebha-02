CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  available_from time NOT NULL DEFAULT '09:00',
  available_to time NOT NULL DEFAULT '20:00',
  remind_before_min integer NOT NULL DEFAULT 30,
  reminders_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

CREATE TABLE public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid(),
  title text NOT NULL,
  total_steps integer NOT NULL DEFAULT 10 CHECK (total_steps > 0),
  done_steps integer NOT NULL DEFAULT 0 CHECK (done_steps >= 0),
  stage_names text[] NOT NULL DEFAULT ARRAY['الأساسيات','التعلّم والممارسة','تطبيق المهارة','المشروع النهائي'],
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goals TO authenticated;
GRANT ALL ON public.goals TO service_role;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own goal" ON public.goals FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Users insert own goal" ON public.goals FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users update own goal" ON public.goals FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users delete own goal" ON public.goals FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL DEFAULT 'task' CHECK (kind IN ('task','appointment')),
  title text NOT NULL,
  category text NOT NULL DEFAULT 'work' CHECK (category IN ('work','personal','study','self')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
  date date NOT NULL,
  start_time time NOT NULL,
  duration_min integer NOT NULL DEFAULT 30 CHECK (duration_min > 0),
  deadline date,
  done boolean NOT NULL DEFAULT false,
  auto_schedule boolean NOT NULL DEFAULT false,
  goal_id uuid REFERENCES public.goals(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX items_user_date_idx ON public.items (user_id, date, start_time);
CREATE INDEX items_goal_id_idx ON public.items (goal_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.items TO authenticated;
GRANT ALL ON public.items TO service_role;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own items" ON public.items FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Users insert own items" ON public.items FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users update own items" ON public.items FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users delete own items" ON public.items FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

ALTER TABLE public.goals ADD CONSTRAINT goals_profile_owner_fk FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.items ADD CONSTRAINT items_profile_owner_fk FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.goals ADD CONSTRAINT goals_four_stages CHECK (array_length(stage_names, 1) = 4);
ALTER TABLE public.goals ADD CONSTRAINT goals_steps_within_total CHECK (done_steps <= total_steps);
ALTER TABLE public.profiles ADD COLUMN address_tone text NOT NULL DEFAULT 'feminine' CHECK (address_tone IN ('feminine', 'masculine'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.profiles (id, name, address_tone)
 VALUES (NEW.id, left(COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', ''), 40), CASE WHEN NEW.raw_user_meta_data->>'address_tone' = 'masculine' THEN 'masculine' ELSE 'feminine' END)
 ON CONFLICT (id) DO NOTHING;
 RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.sync_goal_step_from_item()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.kind = 'task' AND NEW.goal_id IS NOT NULL AND OLD.done IS DISTINCT FROM NEW.done THEN
    UPDATE public.goals
    SET done_steps = greatest(0, least(total_steps, done_steps + CASE WHEN NEW.done THEN 1 ELSE -1 END))
    WHERE id = NEW.goal_id AND user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.sync_goal_step_from_item() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sync_goal_step_from_item() TO authenticated, service_role;
CREATE TRIGGER item_goal_progress AFTER UPDATE OF done ON public.items FOR EACH ROW EXECUTE FUNCTION public.sync_goal_step_from_item();

CREATE OR REPLACE FUNCTION public.advance_goal_step(goal uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  UPDATE public.goals SET done_steps = least(total_steps, done_steps + 1)
  WHERE id = goal AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Goal not found'; END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.advance_goal_step(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.advance_goal_step(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.apply_schedule_plan(moves jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE entry jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF jsonb_typeof(moves) <> 'array' THEN RAISE EXCEPTION 'Moves must be an array'; END IF;
  FOR entry IN SELECT jsonb_array_elements(moves) LOOP
    UPDATE public.items SET date = (entry->>'date')::date, start_time = (entry->>'start_time')::time
    WHERE id = (entry->>'id')::uuid AND user_id = auth.uid() AND NOT done;
    IF NOT FOUND THEN RAISE EXCEPTION 'Item not found or already complete'; END IF;
  END LOOP;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_schedule_plan(jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.apply_schedule_plan(jsonb) TO authenticated;