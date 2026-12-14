import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { panelKeys } from "@/lib/icon-keys";
import { PageHead } from "@/components/panel/kit";
import IconKeys from "@/components/panel/IconKeys";

export const metadata: Metadata = { title: "Pixel icon" };

export default async function IconKeysPage() {
  await requireAdmin();
  const { keys, now } = await panelKeys();
  return (
    <>
      <PageHead
        title="Pixel icon"
        text="Kody dostępu do generowania ikon z AI. Po wpłacie na Discordzie utwórz kod i wyślij go kupującemu. Dni liczą się od wpisania kodu na stronie."
      />
      <IconKeys keys={keys} now={now} />
    </>
  );
}
