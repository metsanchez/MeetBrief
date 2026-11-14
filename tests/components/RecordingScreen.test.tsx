import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RecordingScreen } from "../../src/components/RecordingScreen";
import type { AppConfig } from "../../src/types";

const startRecording = vi.fn();
const stopRecording = vi.fn();
const cancelRecording = vi.fn();
const toggleMicMute = vi.fn();
const setMeetingTitle = vi.fn();

vi.mock("../../src/hooks/useRecording", () => ({
  useRecording: () => ({
    isRecording: false,
    formattedTime: "00:00:00",
    meetingTitle: "",
    error: null,
    micMuted: false,
    bgTranscribed: 0,
    audioLevel: 0,
    setMeetingTitle,
    startRecording,
    stopRecording,
    cancelRecording,
    toggleMicMute,
  }),
}));

const config: AppConfig = {
  apiKey: "test",
  providerId: "openai",
  apiBaseUrl: "https://api.openai.com/v1",
  chatModel: "gpt-4o-mini",
  transcriptionModel: "whisper-1",
  notesDir: "/tmp/notes",
  recordingsDir: "/tmp/recordings",
  useLoopback: true,
  liveTranscription: false,
  defaultMeetingType: "general",
};

describe("RecordingScreen hero kompozisyonu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("markayı hero seviyesinde gösterir ve tek kayıt CTA’sı sunar", () => {
    render(
      <RecordingScreen
        recordingsDir={config.recordingsDir}
        config={config}
        onRecordingStopped={vi.fn()}
      />
    );

    const brand = screen.getByRole("heading", { level: 1, name: "ZoomInOut" });
    expect(brand).toHaveClass("brand-mark");
    expect(screen.getByText("Toplantıyı yakala, notu netleştir.")).toBeInTheDocument();

    const cta = screen.getByRole("button", { name: "Kaydı başlat" });
    expect(cta).toHaveClass("btn-record");
    expect(cta.querySelector(".record-pulse-ring")).not.toBeNull();

    const startButtons = screen.getAllByRole("button", { name: /Kaydı Başlat|Kaydı başlat/i });
    expect(startButtons).toHaveLength(1);
  });

  it("idle durumda aperture atmosferi ve hero-cta sarmalayıcısı kullanır", () => {
    const { container } = render(
      <RecordingScreen
        recordingsDir={config.recordingsDir}
        config={config}
        onRecordingStopped={vi.fn()}
      />
    );

    expect(container.querySelector(".recording-screen.is-idle")).not.toBeNull();
    expect(container.querySelector(".recording-atmosphere")).not.toBeNull();
    expect(container.querySelector(".hero-cta .btn-record")).not.toBeNull();
  });

  it("CTA kaydı başlatır", () => {
    render(
      <RecordingScreen
        recordingsDir={config.recordingsDir}
        config={config}
        onRecordingStopped={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Kaydı başlat" }));
    expect(startRecording).toHaveBeenCalledTimes(1);
  });
});
