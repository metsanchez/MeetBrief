use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use hound::{WavSpec, WavWriter};
use std::io::BufWriter;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};

#[derive(serde::Serialize, Clone)]
pub struct AudioDevice {
    pub name: String,
    pub id: String,
    pub is_loopback: bool,
    pub is_default: bool,
}

pub fn list_audio_devices() -> Vec<AudioDevice> {
    let host = cpal::default_host();
    let mut devices = Vec::new();

    if let Some(device) = host.default_output_device() {
        if let Ok(desc) = device.description() {
            let raw = desc.name().to_string();
            devices.push(AudioDevice {
                name: format!("{} (Sistem Sesi)", raw),
                id: raw,
                is_loopback: true,
                is_default: true,
            });
        }
    }

    let default_input_name = host
        .default_input_device()
        .and_then(|d| d.description().ok().map(|desc| desc.name().to_string()));

    if let Ok(input_devices) = host.input_devices() {
        for device in input_devices {
            if let Ok(desc) = device.description() {
                let raw = desc.name().to_string();
                let is_default = default_input_name.as_deref() == Some(&raw);
                devices.push(AudioDevice {
                    name: raw.clone(),
                    id: raw,
                    is_loopback: false,
                    is_default,
                });
            }
        }
    }

    devices
}

pub fn find_input_device_by_name(name: &str) -> Option<cpal::Device> {
    let host = cpal::default_host();
    if let Ok(devices) = host.input_devices() {
        for device in devices {
            if let Ok(desc) = device.description() {
                if desc.name() == name {
                    return Some(device);
                }
            }
        }
    }
    None
}

#[derive(serde::Serialize, Clone)]
pub struct AudioLevels {
    pub system: u32,
    pub mic: u32,
    pub peak: u32,
}

pub struct AudioRecorder {
    is_recording: Arc<AtomicBool>,
    is_paused: Arc<AtomicBool>,
    mic_muted: Arc<AtomicBool>,
    completed_chunks: Arc<Mutex<Vec<String>>>,
    sys_audio_level: Arc<AtomicU32>,
    mic_audio_level: Arc<AtomicU32>,
    thread_handle: Mutex<Option<std::thread::JoinHandle<()>>>,
    output_dir: PathBuf,
    chunk_duration_secs: u64,
    use_loopback: bool,
    input_device_name: Option<String>,
}

impl AudioRecorder {
    pub fn new(
        output_dir: PathBuf,
        chunk_duration_secs: u64,
        use_loopback: bool,
        input_device_name: Option<String>,
    ) -> Self {
        Self {
            is_recording: Arc::new(AtomicBool::new(false)),
            is_paused: Arc::new(AtomicBool::new(false)),
            mic_muted: Arc::new(AtomicBool::new(false)),
            completed_chunks: Arc::new(Mutex::new(Vec::new())),
            sys_audio_level: Arc::new(AtomicU32::new(0)),
            mic_audio_level: Arc::new(AtomicU32::new(0)),
            thread_handle: Mutex::new(None),
            output_dir,
            chunk_duration_secs,
            use_loopback,
            input_device_name,
        }
    }

    pub fn get_audio_level(&self) -> u32 {
        self.sys_audio_level
            .load(Ordering::Relaxed)
            .max(self.mic_audio_level.load(Ordering::Relaxed))
    }

    pub fn get_audio_levels(&self) -> AudioLevels {
        let system = self.sys_audio_level.load(Ordering::Relaxed);
        let mic = self.mic_audio_level.load(Ordering::Relaxed);
        AudioLevels {
            system,
            mic,
            peak: system.max(mic),
        }
    }

    pub fn set_paused(&self, paused: bool) {
        self.is_paused.store(paused, Ordering::SeqCst);
        if paused {
            self.sys_audio_level.store(0, Ordering::Relaxed);
            self.mic_audio_level.store(0, Ordering::Relaxed);
        }
        eprintln!("Recording paused: {}", paused);
    }

    pub fn is_paused(&self) -> bool {
        self.is_paused.load(Ordering::SeqCst)
    }

    pub fn start(&self) -> Result<(), String> {
        if self.is_recording.load(Ordering::SeqCst) {
            return Err("Already recording".into());
        }

        std::fs::create_dir_all(&self.output_dir)
            .map_err(|e| format!("Failed to create output dir: {}", e))?;

        let (setup_tx, setup_rx) = std::sync::mpsc::channel::<Result<(), String>>();

        self.is_recording.store(true, Ordering::SeqCst);
        self.is_paused.store(false, Ordering::SeqCst);
        self.mic_muted.store(false, Ordering::SeqCst);
        self.sys_audio_level.store(0, Ordering::Relaxed);
        self.mic_audio_level.store(0, Ordering::Relaxed);

        let is_recording = self.is_recording.clone();
        let is_paused = self.is_paused.clone();
        let mic_muted = self.mic_muted.clone();
        let completed_chunks = self.completed_chunks.clone();
        let sys_audio_level = self.sys_audio_level.clone();
        let mic_audio_level = self.mic_audio_level.clone();
        let output_dir = self.output_dir.clone();
        let chunk_duration = self.chunk_duration_secs;
        let use_loopback = self.use_loopback;
        let input_device_name = self.input_device_name.clone();

        let handle = std::thread::spawn(move || {
            match record_audio(
                is_recording.clone(),
                is_paused,
                mic_muted,
                completed_chunks,
                sys_audio_level.clone(),
                mic_audio_level.clone(),
                output_dir,
                chunk_duration,
                use_loopback,
                input_device_name,
                setup_tx,
            ) {
                Ok(()) => {}
                Err(e) => {
                    is_recording.store(false, Ordering::SeqCst);
                    eprintln!("Recording error: {}", e);
                }
            }
            sys_audio_level.store(0, Ordering::Relaxed);
            mic_audio_level.store(0, Ordering::Relaxed);
        });

        {
            let mut handle_guard = self
                .thread_handle
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            *handle_guard = Some(handle);
        }

        match setup_rx.recv_timeout(std::time::Duration::from_secs(5)) {
            Ok(Ok(())) => Ok(()),
            Ok(Err(e)) => {
                self.is_recording.store(false, Ordering::SeqCst);
                let handle = self
                    .thread_handle
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .take();
                if let Some(h) = handle {
                    let _ = h.join();
                }
                Err(e)
            }
            Err(_) => {
                self.is_recording.store(false, Ordering::SeqCst);
                Err("Timeout waiting for recording to start".to_string())
            }
        }
    }

    pub fn stop(&self) -> Result<Vec<PathBuf>, String> {
        self.is_recording.store(false, Ordering::SeqCst);
        self.is_paused.store(false, Ordering::SeqCst);

        let handle = self
            .thread_handle
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .take();
        if let Some(h) = handle {
            let _ = h.join();
        }

        self.sys_audio_level.store(0, Ordering::Relaxed);
        self.mic_audio_level.store(0, Ordering::Relaxed);

        let mut chunks: Vec<PathBuf> = std::fs::read_dir(&self.output_dir)
            .map_err(|e| format!("Failed to read output dir: {}", e))?
            .filter_map(|entry| entry.ok())
            .map(|entry| entry.path())
            .filter(|path| path.extension().map_or(false, |ext| ext == "wav"))
            .collect();

        chunks.sort();
        Ok(chunks)
    }

    pub fn is_recording(&self) -> bool {
        self.is_recording.load(Ordering::SeqCst)
    }

    pub fn set_mic_muted(&self, muted: bool) {
        self.mic_muted.store(muted, Ordering::SeqCst);
        if muted {
            self.mic_audio_level.store(0, Ordering::Relaxed);
        }
        eprintln!("Mic muted: {}", muted);
    }

    pub fn is_mic_muted(&self) -> bool {
        self.mic_muted.load(Ordering::SeqCst)
    }

    pub fn get_completed_chunks(&self) -> Vec<String> {
        self.completed_chunks
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }
}

type SharedWriter = Arc<Mutex<Option<WavWriter<BufWriter<std::fs::File>>>>>;

struct ActiveStream {
    stream: cpal::Stream,
    writer: SharedWriter,
}

const OUTPUT_SAMPLE_RATE: u32 = 16000;

struct DownsampleState {
    ratio: f64,
    accumulator: f64,
    sum: f64,
    count: u32,
    input_channels: u16,
}

impl DownsampleState {
    fn new(input_rate: u32, input_channels: u16) -> Self {
        let safe_rate = input_rate.max(1);
        let safe_channels = input_channels.max(1);
        Self {
            ratio: safe_rate as f64 / OUTPUT_SAMPLE_RATE as f64,
            accumulator: 0.0,
            sum: 0.0,
            count: 0,
            input_channels: safe_channels,
        }
    }

    fn process(&mut self, data: &[f32]) -> Vec<f32> {
        let ch = (self.input_channels as usize).max(1);
        let frame_count = data.len() / ch;
        let est_out = ((frame_count as f64) / self.ratio.max(0.01)).ceil() as usize + 1;
        let mut output = Vec::with_capacity(est_out);

        if self.ratio <= 1.0 {
            for frame in data.chunks(ch) {
                let mono: f32 = frame.iter().sum::<f32>() / frame.len() as f32;
                self.accumulator += 1.0;
                while self.accumulator >= self.ratio {
                    output.push(mono);
                    self.accumulator -= self.ratio;
                }
            }
            return output;
        }

        for frame in data.chunks(ch) {
            let mono: f32 = frame.iter().sum::<f32>() / frame.len() as f32;

            self.sum += mono as f64;
            self.count += 1;
            self.accumulator += 1.0;

            if self.accumulator >= self.ratio {
                let avg = (self.sum / self.count as f64) as f32;
                output.push(avg);
                self.accumulator -= self.ratio;
                self.sum = 0.0;
                self.count = 0;
            }
        }

        output
    }
}

fn build_recording_stream(
    device: &cpal::Device,
    output_dir: &PathBuf,
    prefix: &str,
    chunk_duration_secs: u64,
    is_recording: Arc<AtomicBool>,
    is_paused: Arc<AtomicBool>,
    mute_flag: Option<Arc<AtomicBool>>,
    completed_chunks: Arc<Mutex<Vec<String>>>,
    audio_level: Arc<AtomicU32>,
) -> Result<ActiveStream, String> {
    let config = if device.supports_input() {
        device.default_input_config()
    } else {
        device.default_output_config()
    }
    .map_err(|e| format!("Failed to get config: {}", e))?;

    let input_rate = config.sample_rate();
    let input_channels = config.channels();

    eprintln!(
        "[{}] Input: {}Hz, {}ch → Output: {}Hz, 1ch ({}x smaller)",
        prefix, input_rate, input_channels, OUTPUT_SAMPLE_RATE,
        (input_rate as u64 * input_channels as u64) / OUTPUT_SAMPLE_RATE as u64
    );

    let out_spec = WavSpec {
        channels: 1,
        sample_rate: OUTPUT_SAMPLE_RATE,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };

    let samples_per_chunk = (OUTPUT_SAMPLE_RATE as u64 * chunk_duration_secs) as usize;

    let chunk_index = Arc::new(Mutex::new(0u32));
    let sample_count = Arc::new(Mutex::new(0usize));
    let downsampler = Arc::new(Mutex::new(DownsampleState::new(input_rate, input_channels)));

    let writer: SharedWriter =
        Arc::new(Mutex::new(Some(create_chunk_writer(output_dir, prefix, 0, out_spec)?)));

    let writer_clone = writer.clone();
    let is_recording_clone = is_recording.clone();
    let is_paused_clone = is_paused.clone();
    let output_dir_clone = output_dir.clone();
    let prefix_owned = prefix.to_string();

    let stream = device
        .build_input_stream(
            &config.into(),
            move |data: &[f32], _: &cpal::InputCallbackInfo| {
                if !is_recording_clone.load(Ordering::SeqCst) {
                    return;
                }

                if is_paused_clone.load(Ordering::SeqCst) {
                    audio_level.store(0, Ordering::Relaxed);
                    return;
                }

                if let Some(ref mf) = mute_flag {
                    if mf.load(Ordering::SeqCst) {
                        audio_level.store(0, Ordering::Relaxed);
                        return;
                    }
                }

                if !data.is_empty() {
                    let sum_sq: f32 = data.iter().map(|s| s * s).sum();
                    let rms = (sum_sq / data.len() as f32).sqrt();
                    let level = (rms * 200.0).min(100.0) as u32;
                    audio_level.store(level, Ordering::Relaxed);
                }

                let mono_16k = downsampler
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .process(data);

                let mut guard = writer_clone.lock().unwrap_or_else(|e| e.into_inner());
                let mut sc = sample_count.lock().unwrap_or_else(|e| e.into_inner());
                let mut ci = chunk_index.lock().unwrap_or_else(|e| e.into_inner());

                if let Some(ref mut w) = *guard {
                    for &sample in &mono_16k {
                        let clamped = sample.clamp(-1.0, 1.0);
                        let amplitude = (clamped * i16::MAX as f32) as i16;
                        let _ = w.write_sample(amplitude);
                        *sc += 1;
                    }

                    if *sc >= samples_per_chunk {
                        let finished_path = output_dir_clone.join(
                            format!("{}-{:03}.wav", &prefix_owned, *ci)
                        );
                        if let Some(old_writer) = guard.take() {
                            let _ = old_writer.finalize();
                        }
                        completed_chunks
                            .lock()
                            .unwrap_or_else(|e| e.into_inner())
                            .push(finished_path.to_string_lossy().to_string());
                        *ci += 1;
                        *sc = 0;
                        if let Ok(new_writer) =
                            create_chunk_writer(&output_dir_clone, &prefix_owned, *ci, out_spec)
                        {
                            *guard = Some(new_writer);
                        }
                    }
                }
            },
            |err| eprintln!("Stream error: {}", err),
            None,
        )
        .map_err(|e| format!("Failed to build stream: {}", e))?;

    Ok(ActiveStream { stream, writer })
}

fn record_audio(
    is_recording: Arc<AtomicBool>,
    is_paused: Arc<AtomicBool>,
    mic_muted: Arc<AtomicBool>,
    completed_chunks: Arc<Mutex<Vec<String>>>,
    sys_audio_level: Arc<AtomicU32>,
    mic_audio_level: Arc<AtomicU32>,
    output_dir: PathBuf,
    chunk_duration_secs: u64,
    use_loopback: bool,
    input_device_name: Option<String>,
    setup_tx: std::sync::mpsc::Sender<Result<(), String>>,
) -> Result<(), String> {
    let send_err = |tx: &std::sync::mpsc::Sender<Result<(), String>>, e: String| {
        let _ = tx.send(Err(e.clone()));
        e
    };

    let host = cpal::default_host();
    let mut active_streams: Vec<ActiveStream> = Vec::new();

    let resolve_mic = || -> Result<cpal::Device, String> {
        if let Some(ref name) = input_device_name {
            if let Some(dev) = find_input_device_by_name(name) {
                eprintln!("Using selected input device: {:?}", name);
                return Ok(dev);
            }
            eprintln!("Selected device '{}' not found, falling back to default", name);
        }
        host.default_input_device()
            .ok_or_else(|| "No microphone found.".to_string())
    };

    if use_loopback {
        let loopback_device = host.default_output_device()
            .ok_or_else(|| send_err(&setup_tx, "No output device found for loopback.".into()))?;

        let lb_name = loopback_device.description().map(|d| d.name().to_string()).unwrap_or_default();
        eprintln!("Loopback device: {:?}", lb_name);

        let lb_stream = build_recording_stream(
            &loopback_device, &output_dir, "sys", chunk_duration_secs, is_recording.clone(), is_paused.clone(), None, completed_chunks.clone(), sys_audio_level.clone()
        ).map_err(|e| send_err(&setup_tx, format!("Loopback setup failed: {}", e)))?;

        active_streams.push(lb_stream);

        let mic_device = resolve_mic()
            .map_err(|e| send_err(&setup_tx, e))?;

        let mic_name = mic_device.description().map(|d| d.name().to_string()).unwrap_or_default();
        eprintln!("Microphone device: {:?}", mic_name);

        let mic_stream = build_recording_stream(
            &mic_device, &output_dir, "mic", chunk_duration_secs, is_recording.clone(), is_paused.clone(), Some(mic_muted), completed_chunks.clone(), mic_audio_level.clone()
        ).map_err(|e| send_err(&setup_tx, format!("Mic setup failed: {}", e)))?;

        active_streams.push(mic_stream);

        eprintln!("Dual capture started: loopback (others) + microphone (you)");
    } else {
        let mic_device = resolve_mic()
            .map_err(|e| send_err(&setup_tx, e))?;

        let mic_name = mic_device.description().map(|d| d.name().to_string()).unwrap_or_default();
        eprintln!("Microphone device: {:?}", mic_name);

        let mic_stream = build_recording_stream(
            &mic_device, &output_dir, "chunk", chunk_duration_secs, is_recording.clone(), is_paused.clone(), Some(mic_muted), completed_chunks.clone(), mic_audio_level.clone()
        ).map_err(|e| send_err(&setup_tx, format!("Mic setup failed: {}", e)))?;

        active_streams.push(mic_stream);

        eprintln!("Single capture started: microphone only");
    }

    for active in &active_streams {
        active.stream.play()
            .map_err(|e| send_err(&setup_tx, format!("Failed to play stream: {}", e)))?;
    }

    let _ = setup_tx.send(Ok(()));

    while is_recording.load(Ordering::SeqCst) {
        std::thread::sleep(std::time::Duration::from_millis(100));
    }

    for active in active_streams {
        let ActiveStream { stream, writer } = active;
        drop(stream);
        let mut guard = writer.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(final_writer) = guard.take() {
            let _ = final_writer.finalize();
        }
    }

    eprintln!("Audio capture stopped");
    Ok(())
}

fn create_chunk_writer(
    output_dir: &PathBuf,
    prefix: &str,
    chunk_index: u32,
    spec: WavSpec,
) -> Result<WavWriter<BufWriter<std::fs::File>>, String> {
    let path = output_dir.join(format!("{}-{:03}.wav", prefix, chunk_index));
    eprintln!("Creating WAV chunk: {:?}", path);
    WavWriter::create(path, spec).map_err(|e| format!("Failed to create WAV writer: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn downsamples_48khz_stereo_to_16khz_mono() {
        let mut state = DownsampleState::new(48000, 2);
        let frames = 300;
        let mut input = Vec::with_capacity(frames * 2);
        for _ in 0..frames {
            input.push(0.2f32);
            input.push(0.6f32);
        }

        let output = state.process(&input);
        assert_eq!(output.len(), frames / 3);
        for sample in output {
            assert!((sample - 0.4).abs() < 1e-5, "expected ~0.4, got {}", sample);
        }
    }

    #[test]
    fn passes_through_16khz_mono() {
        let mut state = DownsampleState::new(16000, 1);
        let input = vec![0.1f32, -0.25, 0.5, 0.8, -1.0];

        let output = state.process(&input);
        assert_eq!(output.len(), input.len());
        for (got, expected) in output.iter().zip(input.iter()) {
            assert!((got - expected).abs() < 1e-6);
        }
    }

    #[test]
    fn upsamples_8khz_mono_to_16khz_without_panic() {
        let mut state = DownsampleState::new(8000, 1);
        let input: Vec<f32> = (0..100).map(|i| (i as f32) / 100.0).collect();

        let output = state.process(&input);
        assert!(
            output.len() >= 198 && output.len() <= 202,
            "expected ~200 samples, got {}",
            output.len()
        );
    }

    #[test]
    fn guards_zero_sample_rate_and_zero_channels() {
        let mut state = DownsampleState::new(0, 0);
        let output = state.process(&[0.5f32, -0.5]);
        assert!(!output.is_empty());
    }
}
