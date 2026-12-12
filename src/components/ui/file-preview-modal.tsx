"use client";

import { ExternalLink } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";

interface FilePreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  fileUrl: string | null;
}

export function FilePreviewModal({
  open,
  onClose,
  title,
  fileUrl,
}: FilePreviewModalProps) {
  const { t } = useLanguage();
  if (!fileUrl) return null;

  const isPdf = fileUrl.toLowerCase().split("?")[0].endsWith(".pdf");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      className="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="overflow-hidden rounded-md border border-zinc-200 bg-[#FAFAFA]">
          {isPdf ? (
            <iframe
              src={fileUrl}
              title={title}
              className="h-[68vh] w-full"
            />
          ) : (
            <div className="flex max-h-[68vh] items-center justify-center p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fileUrl}
                alt={title}
                className="max-h-[65vh] w-auto rounded object-contain"
              />
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <a href={fileUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-4 w-4" />
              {t("common.download")}
            </Button>
          </a>
          <Button size="sm" onClick={onClose}>
            {t("common.close")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
