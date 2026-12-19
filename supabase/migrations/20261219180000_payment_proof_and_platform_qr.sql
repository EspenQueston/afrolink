-- WeChat Pay / Alipay QR Code payment config & payment proof columns for partner_subscriptions
ALTER TABLE public.partner_subscriptions
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS payment_proof_url text;

CREATE TABLE IF NOT EXISTS public.platform_payment_config (
  id text PRIMARY KEY DEFAULT 'default',
  wechat_qr_url text,
  alipay_qr_url text,
  wechat_account_name text,
  alipay_account_name text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_payment_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_payment_config FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'platform_payment_config'
      AND policyname = 'Public read platform payment config'
  ) THEN
    CREATE POLICY "Public read platform payment config"
      ON public.platform_payment_config
      FOR SELECT
      USING (true);
  END IF;
END $$;

INSERT INTO public.platform_payment_config (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;
