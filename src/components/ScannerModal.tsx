import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, RotateCcw, Sparkles, X } from "lucide-react";
import { analyzeFoodImage } from "../services/geminiClient";
import {
  compressImageFile,
  compressVideoFrame,
  type CompressedImageResult,
} from "../services/imageUtils";
import type { MealAnalysisResponse } from "../types/nutrition";

interface ScannerModalProps {
  initialMode?: "food" | "label";
  onAnalyzed: (
    result: MealAnalysisResponse,
    previewUrl: string
  ) => void;
  onClose: () => void;
}

export function ScannerModal({
  initialMode = "food",
  onAnalyzed,
  onClose,
}: ScannerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [compressed, setCompressed] = useState<CompressedImageResult | null>(
    null
  );
  const [hint, setHint] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [onClose]);

  const handleStartLiveCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraCaptureInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      // Fall back to native mobile camera file picker
      cameraCaptureInputRef.current?.click();
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    try {
      const result = compressVideoFrame(videoRef.current);
      setCompressed(result);
      stopCamera();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to capture camera frame."
      );
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const result = await compressImageFile(file);
      setCompressed(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process selected image."
      );
    }
  };

  const handleAnalyze = async () => {
    if (!compressed || isAnalyzing) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const effectiveHint =
        hint.trim() ||
        (initialMode === "label"
          ? "Nutrition Facts label — extract serving size, calories, protein, carbs, and fat"
          : undefined);
      const result = await analyzeFoodImage({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        hint: effectiveHint,
      });
      onAnalyzed(result, compressed.previewDataUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to analyze photo. Please try again."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Snap Meal AI scanner"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg bg-white rounded-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200/70">
        {/* Header */}
        <div className="pt-4 px-5 pb-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold font-display text-slate-900">
                {initialMode === "label" ? "Scan Label" : "Snap Meal"}
              </h2>
              <p className="text-xs text-slate-500">
                {initialMode === "label"
                  ? "Capture any Nutrition Facts table for instant macro import"
                  : "Scan any meal, Pinoy dish, or Nutrition Facts label"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              aria-label="Close scanner"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={cameraCaptureInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cameraActive ? (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Photo</span>
                </button>
              </div>
            </div>
          ) : compressed ? (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={compressed.previewDataUrl}
                  alt="Compressed meal preview"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-64 object-cover"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums px-1">
                <span>
                  Compressed: {compressed.width} × {compressed.height}px ·{" "}
                  {compressed.sizeKb} KB
                </span>
                <button
                  type="button"
                  onClick={() => setCompressed(null)}
                  className="min-h-[36px] px-2.5 flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium rounded-lg hover:bg-slate-100"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retake</span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="scanner-hint"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Optional note (helps with sauces or rice cups)
                </label>
                <input
                  id="scanner-hint"
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder="e.g., 1.5 cups garlic rice, chicken adobo"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <Camera className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-xs mx-auto">
                <p className="text-sm font-semibold text-slate-900">
                  {initialMode === "label"
                    ? "Capture a Nutrition Facts label"
                    : "Capture a plate or nutrition label"}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {initialMode === "label"
                    ? "Keep the nutrition panel well-lit and flat for accurate calorie and macro reading."
                    : "Photos are resized to 768px on your device before AI analysis for fast mobile tracking."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleStartLiveCamera}
                  className="min-h-[48px] px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  <span>Take Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[48px] px-4 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Upload Image</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}
        </div>

        {/* Sticky Footer CTA */}
        {compressed && !cameraActive && (
          <div className="p-4 sm:p-5 border-t border-slate-100 bg-white pb-safe shrink-0">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleAnalyze}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Identifying items & macros...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Analyze Meal</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
