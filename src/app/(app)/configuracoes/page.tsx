import {
  FileText,
  Globe,
  Handshake,
  House,
  LogOut,
  Receipt,
  Tag,
  UserRound,
  Users,
} from "lucide-react";
import type { Metadata } from "next";

import { routes } from "@/components/layout/navigation";
import { ThemeChooser } from "@/components/layout/theme-chooser";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardSection } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { ListCard, ListRow } from "@/components/ui/list-row";
import { signOut } from "@/features/auth/actions";
import { requireOwner } from "@/features/auth/session";
import { listChalets } from "@/features/chalets";
import { getNotificationSettings, NotificationSettings } from "@/features/notifications";
import { pluralize } from "@/lib/format";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const [owner, chalets, notifications] = await Promise.all([
    requireOwner(),
    listChalets(),
    getNotificationSettings(),
  ]);

  return (
    <>
      <PageHeader title="Configurações" />
      {/* Computador: menu à esquerda, aparência e notificações à direita. */}
      <PageBody className="lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
        <div className="contents lg:flex lg:flex-col lg:gap-7">
          <Card className="flex items-center gap-4 p-5">
            <Avatar name={owner.fullName} src={owner.avatarUrl} color="#F29A3E" size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-semibold">{owner.fullName}</p>
              <p className="text-ink-muted truncate text-sm">{owner.email}</p>
            </div>
          </Card>

          <ListCard>
            <ListRow
              href={routes.chalets}
              leading={
                <IconTile>
                  <House />
                </IconTile>
              }
              title="Bangalôs"
              subtitle={`${pluralize(chalets.length, "bangalô cadastrado", "bangalôs cadastrados")} · capacidade, diária, horários`}
            />
            <ListRow
              href={routes.fees}
              leading={
                <IconTile tone="neutral">
                  <Receipt />
                </IconTile>
              }
              title="Taxas"
              subtitle="Limpeza, pet e energia: quanto e como cobrar"
            />
            <ListRow
              href={routes.packages}
              leading={
                <IconTile tone="neutral">
                  <Tag />
                </IconTile>
              }
              title="Pacotes"
              subtitle="Valores fechados: fim de semana, feriado…"
            />
            <ListRow
              href={routes.brokers}
              leading={
                <IconTile tone="neutral">
                  <Handshake />
                </IconTile>
              }
              title="Corretores"
              subtitle="Nome e WhatsApp de quem traz hóspedes"
            />
            <ListRow
              href={routes.site}
              leading={
                <IconTile tone="neutral">
                  <Globe />
                </IconTile>
              }
              title="Página do site"
              subtitle="Link para o Google, WhatsApp e fotos"
            />
            {/* Atalhos que no computador ficam no menu lateral; no celular moram aqui. */}
            <ListRow
              href={routes.guests}
              itemClassName="md:hidden"
              leading={
                <IconTile tone="neutral">
                  <Users />
                </IconTile>
              }
              title="Hóspedes"
              subtitle="Cadastro, histórico e contato"
            />
            <ListRow
              href={routes.quotes}
              itemClassName="md:hidden"
              leading={
                <IconTile tone="neutral">
                  <FileText />
                </IconTile>
              }
              title="Orçamentos"
              subtitle="Simulações enviadas aos hóspedes"
            />
            <ListRow
              href={routes.profile}
              leading={
                <IconTile tone="neutral">
                  <UserRound />
                </IconTile>
              }
              title="Perfil"
              subtitle="Foto, nome, nome do negócio e chave Pix"
            />
          </ListCard>
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-7">
          <CardSection title="Aparência" titleId="settings-theme">
            <ThemeChooser />
            <p className="text-ink-muted mt-3 text-xs">
              Automático segue o modo claro ou escuro do aparelho. A escolha vale só neste aparelho.
            </p>
          </CardSection>

          <CardSection title="Notificações" titleId="settings-notifications">
            <NotificationSettings settings={notifications} />
          </CardSection>

          <form action={signOut}>
            <Button type="submit" variant="secondary" block size="lg">
              <LogOut aria-hidden="true" />
              Sair da conta
            </Button>
          </form>
        </div>
      </PageBody>
    </>
  );
}
