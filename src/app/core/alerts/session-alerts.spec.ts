import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AUDIO_OUTPUT, AudioOutput } from '../audio/audio-output';
import { NOTIFIER, NotifierPermission } from '../notifications/notifier';
import { AlertSettings } from '../settings/alert-settings';
import { ALERT_SETTINGS_STORAGE } from '../settings/alert-settings.storage';
import { CLOCK } from '../timer/clock';
import { TimerEngine } from '../timer/timer-engine';
import { TIMER_STATE_STORAGE } from '../timer/timer-state.storage';
import { SCREEN_WAKE_LOCK } from '../wake-lock/screen-wake-lock';
import { SessionAlerts } from './session-alerts';

const WORK_MS = 25 * 60_000;

function memory(initial: string | null = null) {
  let value = initial;
  return { load: () => value, save: (next: string) => void (value = next) };
}

function fakeAudio() {
  return {
    ready: signal(true),
    unlock: vi.fn(),
    scheduleChime: vi.fn(),
    cancelChime: vi.fn(),
    completeChime: vi.fn(),
    previewChime: vi.fn(),
    setChimeVolume: vi.fn(),
    setAmbient: vi.fn(),
    setAmbientVolume: vi.fn(),
  } satisfies AudioOutput;
}

function fakeNotifier() {
  const state = { permission: 'default' as NotifierPermission };
  return {
    state,
    permission: () => state.permission,
    request: vi.fn(async (): Promise<NotifierPermission> => (state.permission = 'granted')),
    show: vi.fn(),
  };
}

describe('SessionAlerts', () => {
  let now: number;
  let audio: ReturnType<typeof fakeAudio>;
  let notifier: ReturnType<typeof fakeNotifier>;
  let wakeLock: { set: ReturnType<typeof vi.fn>; reacquire: ReturnType<typeof vi.fn> };

  function setup(timerState: string | null = null) {
    TestBed.configureTestingModule({
      providers: [
        { provide: CLOCK, useValue: { now: () => now } },
        { provide: TIMER_STATE_STORAGE, useValue: memory(timerState) },
        { provide: ALERT_SETTINGS_STORAGE, useValue: memory() },
        { provide: AUDIO_OUTPUT, useValue: audio },
        { provide: NOTIFIER, useValue: notifier },
        { provide: SCREEN_WAKE_LOCK, useValue: wakeLock },
      ],
    });
    const alerts = TestBed.inject(SessionAlerts);
    const engine = TestBed.inject(TimerEngine);
    const settings = TestBed.inject(AlertSettings);
    TestBed.tick();
    return { alerts, engine, settings };
  }

  function finish(engine: TimerEngine, lateMs = 0): void {
    TestBed.tick();
    now = engine.endsAt()! + lateMs;
    engine.tick();
    TestBed.tick();
  }

  beforeEach(() => {
    now = 1_000_000;
    audio = fakeAudio();
    notifier = fakeNotifier();
    wakeLock = { set: vi.fn(), reacquire: vi.fn() };
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
  });

  afterEach(() => vi.restoreAllMocks());

  it('programma il suono alla scadenza e lo annulla in pausa', () => {
    const { engine } = setup();
    engine.start();
    TestBed.tick();
    expect(audio.scheduleChime).toHaveBeenLastCalledWith(WORK_MS);

    audio.cancelChime.mockClear();
    engine.pause();
    TestBed.tick();
    expect(audio.cancelChime).toHaveBeenCalled();
  });

  it('a fine fase suona senza annullare il suono programmato', () => {
    const { engine } = setup();
    engine.start();
    TestBed.tick();
    audio.cancelChime.mockClear();

    finish(engine);

    expect(audio.completeChime).toHaveBeenCalledTimes(1);
    expect(audio.cancelChime).not.toHaveBeenCalled();
  });

  it('con il suono disattivato non programma né suona', () => {
    const { engine, settings } = setup();
    settings.update({ chimeEnabled: false });
    engine.start();
    finish(engine);

    expect(audio.scheduleChime).not.toHaveBeenCalled();
    expect(audio.completeChime).not.toHaveBeenCalled();
  });

  it('una scadenza molto vecchia non avvisa', () => {
    const { engine, settings } = setup();
    settings.update({ notificationsEnabled: true });
    notifier.state.permission = 'granted';
    engine.start();
    finish(engine, 60 * 60_000);

    expect(audio.completeChime).not.toHaveBeenCalled();
    expect(notifier.show).not.toHaveBeenCalled();
  });

  it('una fase scaduta ad app chiusa non suona alla riapertura', () => {
    const snapshot = JSON.stringify({
      version: 1,
      preset: {
        id: '25-5',
        name: '25/5',
        workMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        cyclesBeforeLongBreak: 4,
      },
      status: 'running',
      phase: 'work',
      endsAt: now - 1,
      pausedRemainingMs: null,
      completedCycles: 0,
    });
    const { engine } = setup(snapshot);

    expect(engine.status()).toBe('finished');
    expect(audio.completeChime).not.toHaveBeenCalled();
  });

  it('il sottofondo suona solo durante il focus', () => {
    const { engine, settings } = setup();
    settings.update({ ambient: 'rain' });
    engine.start();
    TestBed.tick();
    expect(audio.setAmbient).toHaveBeenLastCalledWith('rain');

    finish(engine);
    expect(audio.setAmbient).toHaveBeenLastCalledWith(null);

    engine.start(); // pausa breve
    TestBed.tick();
    expect(audio.setAmbient).toHaveBeenLastCalledWith(null);
  });

  it('notifica solo se attivata e l’app non è in primo piano', () => {
    const { engine, settings } = setup();
    settings.update({ notificationsEnabled: true });
    notifier.state.permission = 'granted';
    engine.start();
    finish(engine);
    expect(notifier.show).toHaveBeenCalledWith('Focus completato', 'È il momento di una pausa.');

    notifier.show.mockClear();
    vi.mocked(document.hasFocus).mockReturnValue(true);
    engine.start();
    finish(engine);
    expect(notifier.show).not.toHaveBeenCalled();
  });

  it('invita ad attivare le notifiche solo nella prima sessione', () => {
    const { alerts, engine } = setup();
    expect(alerts.showNotificationPrompt()).toBe(false);

    engine.start();
    TestBed.tick();
    expect(alerts.showNotificationPrompt()).toBe(true);
    expect(notifier.request).not.toHaveBeenCalled();

    engine.stop();
    TestBed.tick();
    engine.start();
    TestBed.tick();
    expect(alerts.showNotificationPrompt()).toBe(false);
  });

  it('attivando le notifiche chiede il permesso e salva la scelta', async () => {
    const { alerts, settings } = setup();
    await alerts.enableNotifications();

    expect(notifier.request).toHaveBeenCalledTimes(1);
    expect(settings.preferences().notificationsEnabled).toBe(true);
    expect(settings.preferences().notificationPromptDone).toBe(true);
  });

  it('sblocca l’audio anche quando il suono viene attivato dal pannello', () => {
    const { settings } = setup();
    settings.update({ chimeEnabled: false });
    const checkbox = document.body.appendChild(document.createElement('input'));
    checkbox.type = 'checkbox';
    checkbox.addEventListener('change', () => settings.update({ chimeEnabled: true }));

    checkbox.click();

    expect(audio.unlock).toHaveBeenCalled();
    checkbox.remove();
  });

  it('tiene acceso lo schermo solo mentre la sessione è in corso', () => {
    const { engine } = setup();
    engine.start();
    TestBed.tick();
    expect(wakeLock.set).toHaveBeenLastCalledWith(true);

    engine.pause();
    TestBed.tick();
    expect(wakeLock.set).toHaveBeenLastCalledWith(false);
  });
});
