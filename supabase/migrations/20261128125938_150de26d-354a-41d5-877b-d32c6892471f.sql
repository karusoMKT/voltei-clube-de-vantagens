CREATE OR REPLACE FUNCTION public.guard_universal_invite_code() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.customer_id IS DISTINCT FROM OLD.customer_id OR NEW.code IS DISTINCT FROM OLD.code THEN RAISE EXCEPTION 'O código universal do cliente não pode ser alterado.'; END IF;
 NEW.updated_at=now();
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_universal_invite_code() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_universal_invite_code BEFORE UPDATE ON public.customer_invite_codes FOR EACH ROW EXECUTE FUNCTION public.guard_universal_invite_code();
CREATE OR REPLACE FUNCTION public.touch_global_referral() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.touch_global_referral() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER touch_global_referral BEFORE UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.touch_global_referral();