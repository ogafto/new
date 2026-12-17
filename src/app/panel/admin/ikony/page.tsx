import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { panelKeys } from "@/lib/icon-keys";
import { panelSamples } from "@/lib/icon-samples";
import { panelModele } from "@/lib/models";
import { PageHead } from "@/components/panel/kit";
import IconKeys from "@/components/panel/IconKeys";
import IconSamples from "@/components/panel/IconSamples";
import ModelList from "@/components/panel/ModelList";

export const metadata: Metadata = { title: "Pixel icon, ramki i modele" };

export default async function IconKeysPage() {
  await requireAdmin();
  const [{ keys, now }, modele, samples] = await Promise.all([panelKeys(), panelModele(), panelSamples()]);
  return (
    <>
      <PageHead
        title="Pixel icon, ramki i modele"
        text="Kody dostępu do generowania ikon, ramek i modeli 3D z AI. Po wpłacie na Discordzie utwórz kod i wyślij go kupującemu. Dni liczą się od wpisania kodu na stronie."
      />
      <IconKeys keys={keys} now={now} />
      <ModelList modele={modele} />
      <IconSamples samples={samples} />
    </>
  );
}
