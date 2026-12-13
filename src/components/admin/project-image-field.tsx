"use client";

import { useEffect, useRef, useState } from "react";
import type { Area } from "react-easy-crop";
import { ImagePlus, Trash2 } from "lucide-react";
import { ImageCropDialog } from "@/components/admin/image-crop-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cropIconImage, cropProjectImage } from "@/lib/image/crop";
import { cleanupUpload } from "@/lib/storage/cleanup-upload";
import { uploadFile } from "@/lib/storage/client";
import { cn } from "@/lib/utils";

type ProjectImageFieldProps = {
  resourceType: "icon" | "project-image";
  value?: string;
  initialValue?: string;
  disabled?: boolean;
  onChange: (key?: string) => void;
  onPendingChange?: (pending: boolean) => void;
  error?: string;
  className?: string;
};

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

export function ProjectImageField({
  resourceType,
  value,
  initialValue,
  disabled = false,
  onChange,
  onPendingChange,
  error,
  className,
}: ProjectImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [sourceUrl, setSourceUrl] = useState<string>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string>();
  const blocked = pending || disabled;
  const invalid = Boolean(error || localError);
  const label = resourceType === "icon" ? "Icon" : "Homepage image";

  useEffect(
    () => () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    },
    [sourceUrl],
  );

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  function closeCropper() {
    if (pending) return;
    setSourceUrl(undefined);
    if (inputRef.current) inputRef.current.value = "";
  }

  function finishCropper() {
    setSourceUrl(undefined);
    if (inputRef.current) inputRef.current.value = "";
  }

  function selectFile(file: File) {
    setLocalError(undefined);
    if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_SOURCE_BYTES) {
      setLocalError("Choose a PNG, JPEG, or WebP image up to 10 MB.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setSourceUrl(URL.createObjectURL(file));
  }

  async function saveCrop(area: Area) {
    if (!sourceUrl) return;
    setPending(true);
    onPendingChange?.(true);
    setLocalError(undefined);

    try {
      const file =
        resourceType === "icon"
          ? await cropIconImage(sourceUrl, area)
          : await cropProjectImage(sourceUrl, area);
      const uploaded = await uploadFile(resourceType, file);
      if (value && value !== initialValue) await cleanupUpload(value);
      setPreviewUrl(URL.createObjectURL(file));
      onChange(uploaded.key);
      finishCropper();
    } catch (uploadError) {
      setLocalError(
        uploadError instanceof Error
          ? uploadError.message
          : `${label} upload failed.`,
      );
    } finally {
      setPending(false);
      onPendingChange?.(false);
    }
  }

  async function removeImage() {
    if (!value || blocked) return;
    setPending(true);
    onPendingChange?.(true);
    setLocalError(undefined);
    try {
      if (value !== initialValue) await cleanupUpload(value);
      onChange(undefined);
      setPreviewUrl(undefined);
    } catch (removeError) {
      setLocalError(
        removeError instanceof Error
          ? removeError.message
          : `${label} removal failed.`,
      );
    } finally {
      setPending(false);
      onPendingChange?.(false);
    }
  }

  const currentImage = value
    ? (previewUrl ??
      `/api/admin/media-preview?key=${encodeURIComponent(value)}`)
    : undefined;

  return (
    <>
      <Field
        className={cn("min-w-0", className)}
        data-invalid={invalid}
        data-disabled={blocked}
      >
        <div className="flex items-center justify-between gap-3">
          <FieldLabel htmlFor={`${resourceType}-upload`}>{label}</FieldLabel>
          {value ? <Badge variant="secondary">Uploaded</Badge> : null}
        </div>

        {currentImage ? (
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- admin preview uses an already-sized upload or a local crop blob. */}
            <img
              src={currentImage}
              alt={`Current ${label.toLowerCase()}`}
              className="size-16 shrink-0 rounded-md border border-border object-cover"
            />
            <div className="flex min-w-0 flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={blocked}
                onClick={() => inputRef.current?.click()}
              >
                <ImagePlus data-icon="inline-start" />
                Change image
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={blocked}
                onClick={() => void removeImage()}
              >
                <Trash2 data-icon="inline-start" />
                Remove
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={blocked}
            onClick={() => inputRef.current?.click()}
            className="w-fit"
          >
            <ImagePlus data-icon="inline-start" />
            Choose image
          </Button>
        )}

        <Input
          ref={inputRef}
          id={`${resourceType}-upload`}
          className="sr-only"
          style={{ width: 1, height: 1 }}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={blocked}
          aria-invalid={invalid}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) selectFile(file);
          }}
        />
        <FieldDescription>
          {pending
            ? "Cropping and uploading…"
            : "PNG, JPEG, or WebP up to 10 MB. You can adjust the square crop before uploading."}
        </FieldDescription>
        <FieldError>{error ?? localError}</FieldError>
      </Field>

      <ImageCropDialog
        sourceUrl={sourceUrl}
        title={`Crop ${label.toLowerCase()}`}
        pending={pending}
        onCancel={closeCropper}
        onConfirm={(area) => area && void saveCrop(area)}
      />
    </>
  );
}
