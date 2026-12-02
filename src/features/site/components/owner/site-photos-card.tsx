import { CardSection } from "@/components/ui/card";
import type { SelectOption } from "@/components/ui/select-field";

import { groupPhotos } from "../../domain/photo-order";
import type { OwnerSitePhoto } from "../../services/site-settings";
import { SitePhotoItem } from "./site-photo-item";
import { SitePhotoUploader } from "./site-photo-uploader";

interface SitePhotosCardProps {
  ownerId: string;
  photos: OwnerSitePhoto[];
  chalets: { id: string; name: string }[];
}

/** Cartão "Fotos do site": enviar, e as fotos agrupadas por área comum e por bangalô. */
export function SitePhotosCard({ ownerId, photos, chalets }: SitePhotosCardProps) {
  const chaletOptions: SelectOption[] = [
    { value: "", label: "Área comum (piscina, jardim, praia)" },
    ...chalets.map((chalet) => ({ value: chalet.id, label: chalet.name })),
  ];
  const groups = groupPhotos(photos, chalets).filter((group) => group.photos.length > 0);

  return (
    <CardSection title="Fotos do site" titleId="site-photos">
      <div className="flex flex-col gap-5">
        <p className="text-ink-muted m-0 text-sm">
          A foto marcada como capa aparece no topo. As fotos de um bangalô aparecem junto dele, e as
          marcadas para a galeria vão para o mosaico “Por dentro”. As marcadas para o Instagram (até
          6) vão para a faixa “Viva antes de chegar”.
        </p>
        <SitePhotoUploader ownerId={ownerId} chaletOptions={chaletOptions} />
        {groups.length === 0 ? (
          <p className="text-ink-muted m-0 text-sm">Nenhuma foto ainda.</p>
        ) : (
          groups.map((group) => (
            <section
              key={group.id ?? "comum"}
              aria-label={group.title}
              className="flex flex-col gap-3"
            >
              <h3 className="text-ink-soft m-0 text-[13px] font-semibold tracking-wide uppercase">
                {group.title}
              </h3>
              <ul role="list" className="m-0 flex list-none flex-col gap-4 p-0">
                {group.photos.map((photo, index) => (
                  <SitePhotoItem
                    key={photo.id}
                    photo={photo}
                    chaletOptions={chaletOptions}
                    first={index === 0}
                    last={index === group.photos.length - 1}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </CardSection>
  );
}
