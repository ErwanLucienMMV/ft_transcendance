import { TestBed } from '@angular/core/testing';
import { Preferences } from '../preferences/preferences';
import { Sounds } from './sounds';

describe('Sounds', () => {
  const opened = vi.fn();
  const started = vi.fn();

  class FakeAudioContext {
    readonly state = 'running';
    readonly currentTime = 0;
    readonly destination = {};
    constructor() {
      opened();
    }
    createOscillator() {
      return { frequency: {}, connect: (next: unknown) => next, start: started, stop: vi.fn() };
    }
    createGain() {
      const gain = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
      return { gain, connect: (next: unknown) => next };
    }
  }

  function userActivation(value: { hasBeenActive: boolean } | undefined): void {
    Object.defineProperty(navigator, 'userActivation', { value, configurable: true });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'userActivation');
  });

  it('opens no audio before the first click, then plays', () => {
    const sounds = TestBed.inject(Sounds);
    userActivation({ hasBeenActive: false });
    sounds.play('move');
    expect(opened).not.toHaveBeenCalled();

    userActivation({ hasBeenActive: true });
    sounds.play('move');
    sounds.play('capture');
    expect(opened).toHaveBeenCalledOnce();
    expect(started).toHaveBeenCalledTimes(3);
  });

  it('still plays in a browser that does not report the activation', () => {
    userActivation(undefined);
    TestBed.inject(Sounds).play('check');
    expect(started).toHaveBeenCalledTimes(2);
  });

  it('stays silent when the player turned sound off', () => {
    vi.spyOn(TestBed.inject(Preferences), 'soundEnabled').mockReturnValue(false);
    TestBed.inject(Sounds).play('end');
    expect(opened).not.toHaveBeenCalled();
  });
});
