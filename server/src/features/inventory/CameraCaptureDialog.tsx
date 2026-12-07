import { Camera, Image as ImageIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Language } from "@/lib/types";

function stopStream(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

function formatCameraError(error: unknown, th: boolean): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return th
      ? "ไม่ได้รับสิทธิ์ใช้กล้อง กรุณาอนุญาตกล้องในเบราว์เซอร์ หรือเปิดกล้องของเครื่องด้านล่าง"
      : "Camera permission was denied. Allow camera access or open the device camera below.";
  }
  if (name === "NotFoundError") {
    return th ? "ไม่พบกล้องบนอุปกรณ์นี้" : "No camera was found on this device.";
  }
  return th
    ? "ไม่สามารถเปิดกล้องในหน้าเว็บได้ กรุณาลองเปิดกล้องของเครื่องหรือเลือกรูป"
    : "Unable to open the in-app camera. Try the device camera or choose an existing photo.";
}

function CameraPreview({
  language,
  onClose,
  onCapture,
  onOpenDeviceCamera,
  onChooseGallery,
}: {
  language: Language;
  onClose: () => void;
  onCapture: (file: File) => void;
  onOpenDeviceCamera: () => void;
  onChooseGallery: () => void;
}) {
  const th = language === "th";
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hasMediaApi =
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function";
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(() =>
    hasMediaApi
      ? null
      : th
        ? "เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องโดยตรง"
        : "This browser does not support direct camera access.",
  );

  useEffect(() => {
    if (!hasMediaApi) return;
    let disposed = false;
    const videoEl = videoRef.current;

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      .then((stream) => {
        if (disposed || !videoEl) {
          stopStream(stream);
          return;
        }
        streamRef.current = stream;
        videoEl.srcObject = stream;
        return videoEl.play().catch(() => {});
      })
      .catch((error: unknown) => {
        stopStream(streamRef.current);
        streamRef.current = null;
        if (!disposed) {
          setCameraError(formatCameraError(error, th));
        }
      });

    return () => {
      disposed = true;
      stopStream(streamRef.current);
      streamRef.current = null;
      if (videoEl) {
        videoEl.srcObject = null;
      }
    };
  }, [hasMediaApi, th]);

  function handleSnap() {
    const video = videoRef.current;
    if (!video || capturing) return;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError(
        th ? "ไม่สามารถบันทึกรูปจากกล้องได้" : "Could not capture frame from camera.",
      );
      return;
    }
    setCapturing(true);
    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCapturing(false);
          setCameraError(
            th ? "ไม่สามารถสร้างไฟล์รูปภาพได้" : "Could not create photo file.",
          );
          return;
        }
        onClose();
        onCapture(new File([blob], "food-photo.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  }

  return (
    <>
      {cameraError ? (
        <div
          role="alert"
          className="grid gap-3 rounded-lg border border-bad-border bg-bad-surface p-3.5 text-sm text-bad-ink"
        >
          <p className="m-0 font-medium">{cameraError}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                onClose();
                onOpenDeviceCamera();
              }}
            >
              <Camera size={16} aria-hidden="true" />
              {th ? "เปิดกล้องของเครื่อง" : "Open device camera"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onChooseGallery();
              }}
            >
              <ImageIcon size={16} aria-hidden="true" />
              {th ? "เลือกรูปที่มีอยู่" : "Choose existing photo"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={() => setReady(true)}
            onCanPlay={() => setReady(true)}
            className="aspect-[4/3] w-full object-cover"
          />
        </div>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {th ? "ยกเลิก" : "Cancel"}
        </Button>
        {!cameraError && (
          <Button
            type="button"
            variant="primary"
            disabled={!ready || capturing}
            onClick={handleSnap}
          >
            <Camera size={17} aria-hidden="true" />
            {th ? "ถ่ายรูป" : "Take photo"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

export function CameraCaptureDialog({
  open,
  language,
  onOpenChange,
  onCapture,
  onOpenDeviceCamera,
  onChooseGallery,
}: {
  open: boolean;
  language: Language;
  onOpenChange: (open: boolean) => void;
  onCapture: (file: File) => void;
  onOpenDeviceCamera: () => void;
  onChooseGallery: () => void;
}) {
  const th = language === "th";
  const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{th ? "ถ่ายรูปอาหาร" : "Take food photo"}</DialogTitle>
          <DialogDescription>
            {th
              ? "จัดอาหารให้อยู่ในกรอบแล้วกดถ่ายรูป"
              : "Frame your food item and tap capture."}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CameraPreview
            language={language}
            onClose={handleClose}
            onCapture={onCapture}
            onOpenDeviceCamera={onOpenDeviceCamera}
            onChooseGallery={onChooseGallery}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
