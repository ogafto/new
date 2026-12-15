import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { panelKeys } from "@/lib/icon-keys";
import { panelSamples } from "@/lib/icon-samples";
import { PageHead } from "@/components/panel/kit";
import IconKeys from "@/components/panel/IconKeys";
import IconSamples from "@/components/panel/IconSamples";

export const metadata: Metadata = { title: "Pixel icon i ramki" };

export default async function IconKeysPage() {
  await requireAdmin();
  const [{ keys, now }, samples] = await Promise.all([panelKeys(), panelSamples()]);
  return (
    <>
      <PageHead
        title="Pixel icon i ramki"
        text="Kody dostępu do generowania ikon i ramek z AI. Po wpłacie na Discordzie utwórz kod i wyślij go kupującemu. Dni liczą się od wpisania kodu na stronie."
      />
      <IconKeys keys={keys} now={now} />
      <IconSamples samples={samples} />
    </>
  );
}
