import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AuthSession } from '../../core/auth/auth-session';
import { SessionLifecycle } from '../../core/auth/session-lifecycle';
import { Preferences } from '../../core/preferences/preferences';
import { RealtimeService, ServerEvent } from '../../core/realtime/realtime.service';
import { Sounds } from '../../core/sound/sounds';
import { PageTitle } from '../../core/title/page-title';
import { Challenges } from '../social/challenge';
import { GameChatApi } from './game-chat';
import { GamePage } from './game-page';
import { GamesApi } from './games-api';

const id = '00000000-0000-4000-8000-000000000001';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const white = { id: 'me', username: 'Ta2b', avatarUrl: null, elo: 1000, color: 'WHITE' };
const black = { id: 'rival', username: 'Rival', avatarUrl: null, elo: 1000, color: 'BLACK' };

describe('Live game page', () => {
  let events: Subject<ServerEvent>;
  let transport: {
    state: ReturnType<typeof signal<string>>;
    events: unknown;
    connect: ReturnType<typeof vi.fn>;
    joinGame: ReturnType<typeof vi.fn>;
    leaveGame: ReturnType<typeof vi.fn>;
    spectateGame: ReturnType<typeof vi.fn>;
    stopSpectating: ReturnType<typeof vi.fn>;
    send: ReturnType<typeof vi.fn>;
  };
  let query: Record<string, string>;
  let api: {
    get: ReturnType<typeof vi.fn>;
    resumeBot: ReturnType<typeof vi.fn>;
    createBot: ReturnType<typeof vi.fn>;
  };
  let challenges: { send: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    events = new Subject();
    transport = {
      state: signal('connected'),
      events: events.asObservable(),
      connect: vi.fn(),
      joinGame: vi.fn(() => true),
      leaveGame: vi.fn(() => true),
      spectateGame: vi.fn(() => true),
      stopSpectating: vi.fn(() => true),
      send: vi.fn(() => true),
    };
    query = {};
    api = { get: vi.fn(), resumeBot: vi.fn(), createBot: vi.fn(() => of({ gameId: 'next' })) };
    challenges = { send: vi.fn(() => of(undefined)) };
    TestBed.configureTestingModule({
      imports: [GamePage],
      providers: [
        provideRouter([]),
        { provide: RealtimeService, useValue: transport },
        { provide: GamesApi, useValue: api },
        { provide: Challenges, useValue: challenges },
        {
          provide: GameChatApi,
          useValue: { history: () => of({ messages: [], total: 0, limit: 100, offset: 0 }) },
        },
        {
          provide: ActivatedRoute,
          useFactory: () => ({
            paramMap: of(convertToParamMap({ id })),
            queryParamMap: of(convertToParamMap(query)),
          }),
        },
      ],
    });
    TestBed.inject(AuthSession).establish({
      user: { id: 'me', username: 'Ta2b', elo: 1000 },
      accessToken: `x.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }))}.x`,
    });
  });
  afterEach(() => {
    TestBed.inject(AuthSession).clear();
    events.complete();
    vi.useRealTimers();
  });

  function setup() {
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const render = () => {
      TestBed.tick();
      fixture.detectChanges();
    };
    const click = (selector: string) => {
      (element.querySelector(selector) as HTMLElement).click();
      render();
    };
    const button = (text: string) =>
      [...element.querySelectorAll('button')].find((item) => item.textContent?.trim() === text);
    const state = (overrides: Record<string, unknown> = {}) => {
      events.next({
        event: 'GAME_STATE',
        data: {
          id,
          gameId: id,
          status: 'ACTIVE',
          whitePlayer: white,
          blackPlayer: black,
          timeControl: { initialTime: 300_000, increment: 0 },
          board: { fen: START, turn: 'WHITE', halfmoveClock: 0, fullmoveNumber: 1 },
          clocks: { white: 300_000, black: 300_000 },
          result: null,
          drawOffer: null,
          moves: [],
          ...overrides,
        },
      });
      render();
    };
    render();
    return { fixture, element, render, click, button, state };
  }
  const text = (element: HTMLElement, selector: string) =>
    element.querySelector(selector)?.textContent?.trim();

  it('joins the game from the URL and shows both players with their clocks', () => {
    const { element, state } = setup();
    expect(transport.joinGame).toHaveBeenCalledWith(id);
    expect(text(element, '[role="status"]')).toBe('Loading the game…');
    state();
    expect(text(element, '#game-title')).toBe('Your turn');
    expect(text(element, '[data-seat="bottom"] .player')).toBe('Ta2b (you)');
    expect(text(element, '[data-seat="top"] .player')).toBe('Rival');
    expect(text(element, '[data-seat="bottom"] [role="timer"]')).toBe('5:00');
    expect(element.querySelector('.square')?.getAttribute('data-square')).toBe('a8');
  });

  it('counts down the running clock between server updates', () => {
    const { element, state, render } = setup();
    state();
    vi.advanceTimersByTime(3_000);
    render();
    expect(text(element, '[data-seat="bottom"] [role="timer"]')).toBe('4:57');
    expect(text(element, '[data-seat="top"] [role="timer"]')).toBe('5:00');
    events.next({
      event: 'CLOCK_UPDATE',
      data: { gameId: id, clocks: { white: 299_500, black: 300_000 } },
    });
    render();
    expect(text(element, '[data-seat="bottom"] [role="timer"]')).toBe('4:59');
  });

  it('shows the server-projected clock once a sync round trip has measured the delay', () => {
    let now = 1_000;
    const timer = vi.spyOn(performance, 'now').mockImplementation(() => now);
    try {
      const { element, state, render } = setup();
      const sample = { serverTime: new Date().toISOString(), clockStatus: 'RUNNING' };
      state(sample);
      expect(transport.send).toHaveBeenCalledWith('SYNC_CLOCK', { gameId: id, requestId: 1 });
      // The answer took 400 ms, 100 ms of it on the server: the clock was read 150 ms ago.
      now = 1_400;
      events.next({
        event: 'CLOCK_SYNC',
        data: {
          gameId: id,
          requestId: 1,
          clocks: { white: 300_000, black: 300_000 },
          turn: 'WHITE',
          processingMs: 100,
          sampleAgeMs: 0,
          ...sample,
        },
      });
      now = 3_400;
      vi.advanceTimersByTime(100);
      render();
      expect(text(element, '[data-seat="bottom"] [role="timer"]')).toBe('4:57');
      expect(text(element, '[data-seat="top"] [role="timer"]')).toBe('5:00');
    } finally {
      timer.mockRestore();
    }
  });

  it('sends a move, previews it, and drops the preview when the server rejects it', () => {
    const { element, click, state, fixture } = setup();
    state();
    click('[data-square="e2"]');
    click('[data-square="e4"]');
    expect(transport.send).toHaveBeenCalledWith('MAKE_MOVE', {
      gameId: id,
      from: 'e2',
      to: 'e4',
      promotion: null,
    });
    expect(element.querySelector('[data-square="e4"] svg')).not.toBeNull();
    expect(text(element, '#game-title')).toBe('Sending your move…');
    expect(fixture.componentInstance.canPlay()).toBe(false);
    events.next({ event: 'ERROR', data: { code: 'ILLEGAL_MOVE', message: 'no' } });
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    expect(element.querySelector('[data-square="e4"] svg')).toBeNull();
    expect(text(element, '.game-error')).toBe('That move is not legal in this position.');
  });

  it('follows the opponent moves and lists them in pairs', () => {
    const { element, state } = setup();
    state({
      board: {
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
        turn: 'WHITE',
        halfmoveClock: 0,
        fullmoveNumber: 2,
      },
      moves: [
        { number: 1, playerId: 'me', from: 'e2', to: 'e4', notation: 'e4', fen: '', timestamp: '' },
        {
          number: 2,
          playerId: 'rival',
          from: 'e7',
          to: 'e5',
          notation: 'e5',
          fen: '',
          timestamp: '',
        },
      ],
    });
    expect(text(element, '.move-list li')).toBe('e4e5');
    expect(element.querySelector('[data-square="e5"]')?.classList).toContain('last-move');
  });

  /** Both sides have moved: the game can no longer be aborted. */
  const opening = {
    board: {
      fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
      turn: 'WHITE',
      halfmoveClock: 0,
      fullmoveNumber: 2,
    },
    moves: [
      { number: 1, playerId: 'me', from: 'e2', to: 'e4', notation: 'e4', fen: '', timestamp: '' },
      {
        number: 2,
        playerId: 'rival',
        from: 'e7',
        to: 'e5',
        notation: 'e5',
        fen: '',
        timestamp: '',
      },
    ],
  };

  it('offers to abort instead of resigning before both players moved', () => {
    const { button, render, state } = setup();
    state();
    expect(button('Resign')).toBeUndefined();
    button('Abort game')!.click();
    render();
    expect(transport.send).toHaveBeenCalledWith('ABORT_GAME', { gameId: id });
  });

  it('warns that a game without a first move is aborted', () => {
    const { element, state } = setup();
    state({ startedAt: new Date().toISOString() });
    expect(text(element, '[data-first-move]')).toContain('to play a first move');
  });

  it('shows whether the game is rated', () => {
    const { element, state } = setup();
    state({ rated: true });
    expect(text(element, '[data-kind]')).toBe('Rated · 5 + 0');
    state({ rated: false });
    expect(text(element, '[data-kind]')).toBe('Casual · 5 + 0');
  });

  it('tells the player when the opponent left, then lets them claim the win', () => {
    const { element, button, render, state } = setup();
    state({ ...opening });
    events.next({
      event: 'OPPONENT_DISCONNECTED',
      data: {
        gameId: id,
        playerId: 'rival',
        since: new Date(Date.now() - 10_000).toISOString(),
        claimableAt: new Date(Date.now() + 50_000).toISOString(),
      },
    });
    render();
    expect(text(element, '[data-away]')).toContain('Your opponent disconnected');
    expect(button('Claim the win')).toBeUndefined();
    state({
      ...opening,
      away: [
        {
          playerId: 'rival',
          since: new Date(0).toISOString(),
          claimableAt: new Date(0).toISOString(),
        },
      ],
    });
    button('Claim the win')!.click();
    expect(transport.send).toHaveBeenCalledWith('CLAIM_VICTORY', { gameId: id });
    events.next({ event: 'OPPONENT_RECONNECTED', data: { gameId: id, playerId: 'rival' } });
    render();
    expect(element.querySelector('[data-away]')).toBeNull();
  });

  it('offers a draw claim after a threefold repetition', () => {
    const { button, state } = setup();
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    const moves = [...cycle, ...cycle].map((uci, index) => ({
      number: index + 1,
      playerId: index % 2 ? 'rival' : 'me',
      from: uci.slice(0, 2),
      to: uci.slice(2),
      notation: null,
      fen: index % 4 === 3 ? start.replace(' 0 1', ` ${index + 1} ${3 + index / 2}`) : `x${index}`,
      timestamp: '',
    }));
    state({ moves });
    button('Claim draw')!.click();
    expect(transport.send).toHaveBeenCalledWith('CLAIM_DRAW', { gameId: id });
  });

  it('counts repetitions from the position the game started from', () => {
    const { button, state } = setup();
    const start = '4k3/8/8/8/8/8/8/4K2R w K - 0 1';
    const cycle = ['e1d1', 'e8d8', 'd1e1', 'd8e8'];
    const moves = [...cycle, ...cycle].map((uci, index) => ({
      number: index + 1,
      playerId: index % 2 ? 'rival' : 'me',
      from: uci.slice(0, 2),
      to: uci.slice(2),
      notation: null,
      fen: index % 4 === 3 ? start.replace(' 0 1', ` ${index + 1} ${3 + index / 2}`) : `x${index}`,
      timestamp: '',
    }));
    state({ moves });
    expect(button('Claim draw')).toBeFalsy();
    state({ moves, initialFen: start });
    button('Claim draw')!.click();
    expect(transport.send).toHaveBeenCalledWith('CLAIM_DRAW', { gameId: id });
  });

  it('asks for confirmation before resigning', () => {
    const { button, render, state } = setup();
    state({ ...opening });
    button('Resign')!.click();
    render();
    expect(transport.send).not.toHaveBeenCalled();
    button('Keep playing')!.click();
    render();
    button('Resign')!.click();
    render();
    button('Confirm resignation')!.click();
    render();
    expect(transport.send).toHaveBeenCalledWith('RESIGN', { gameId: id });
  });

  it('offers, answers and reports draws', () => {
    const { element, button, render, state } = setup();
    state();
    button('Offer draw')!.click();
    render();
    expect(transport.send).toHaveBeenCalledWith('OFFER_DRAW', { gameId: id });
    state({ drawOffer: { playerId: 'me' } });
    expect(button('Offer draw')).toBeUndefined();
    expect(element.textContent).toContain("Waiting for your opponent's answer");
    state({ drawOffer: { playerId: 'rival' } });
    button('Decline')!.click();
    render();
    expect(transport.send).toHaveBeenCalledWith('DECLINE_DRAW', { gameId: id });
    state({ drawOffer: { playerId: 'rival' } });
    button('Accept draw')!.click();
    render();
    expect(transport.send).toHaveBeenCalledWith('ACCEPT_DRAW', { gameId: id });
    state({ drawOffer: null });
    events.next({ event: 'DRAW_DECLINED', data: { gameId: id, playerId: 'rival' } });
    render();
    expect(element.textContent).toContain('Your draw offer was declined.');
  });

  it('hides the draw offer while a refused offer cools down', () => {
    const { button, state } = setup();
    state({ drawOfferAllowedFrom: { white: 4, black: 0 } });
    expect(button('Offer draw')).toBeUndefined();
    state({ ...opening, drawOfferAllowedFrom: { white: 2, black: 0 } });
    expect(button('Offer draw')).toBeDefined();
  });

  it('shows the final result from my side and stops the clocks', () => {
    const { element, state } = setup();
    state({ status: 'FINISHED', result: { winner: 'BLACK', reason: 'TIMEOUT' } });
    expect(text(element, '#game-title')).toBe('You lost on time');
    expect(element.querySelector('.running')).toBeNull();
    expect(element.querySelector('a[href="/play"]')).not.toBeNull();
    expect(text(element, '.overlay.result')).toBe('Black wins on time');
  });

  it("plays a move queued during the opponent's turn as soon as it is legal", () => {
    const { click, state } = setup();
    const afterE4 = {
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
      turn: 'BLACK',
      halfmoveClock: 0,
      fullmoveNumber: 1,
    };
    state({ board: afterE4, moves: [opening.moves[0]] });
    click('[data-square="g1"]');
    click('[data-square="f3"]');
    expect(transport.send).not.toHaveBeenCalledWith('MAKE_MOVE', expect.anything());
    state(opening);
    expect(transport.send).toHaveBeenCalledWith('MAKE_MOVE', {
      gameId: id,
      from: 'g1',
      to: 'f3',
      promotion: null,
    });
  });

  it('waits for confirmation before sending a move when the player asked for it', () => {
    const preferences = TestBed.inject(Preferences);
    preferences.setConfirmMoves(true);
    try {
      const { element, click, state, button, render } = setup();
      state();
      click('[data-square="g1"]');
      click('[data-square="f3"]');
      expect(transport.send).not.toHaveBeenCalledWith('MAKE_MOVE', expect.anything());
      expect(text(element, '[data-confirm-move] p')).toBe('Play Nf3?');
      expect(element.querySelector('[data-square="f3"] svg')).not.toBeNull();
      // The clock is updated every second: the question stays until the player answers.
      events.next({
        event: 'CLOCK_UPDATE',
        data: { gameId: id, clocks: { white: 290_000, black: 300_000 } },
      });
      render();
      expect(text(element, '[data-confirm-move] p')).toBe('Play Nf3?');
      button('Cancel')!.click();
      TestBed.tick();
      expect(element.querySelector('[data-confirm-move]')).toBeNull();
      click('[data-square="e2"]');
      click('[data-square="e4"]');
      button('Confirm move')!.click();
      TestBed.tick();
      expect(transport.send).toHaveBeenCalledWith('MAKE_MOVE', {
        gameId: id,
        from: 'e2',
        to: 'e4',
        promotion: null,
      });
    } finally {
      preferences.setConfirmMoves(false);
    }
  });

  it('drops the move waiting for confirmation when the game ends', () => {
    const preferences = TestBed.inject(Preferences);
    preferences.setConfirmMoves(true);
    try {
      const { element, click, state } = setup();
      state();
      click('[data-square="g1"]');
      click('[data-square="f3"]');
      expect(element.querySelector('[data-confirm-move]')).not.toBeNull();
      // Same position, but the clock ran out.
      state({ status: 'FINISHED', result: { winner: 'BLACK', reason: 'TIMEOUT' } });
      expect(element.querySelector('[data-confirm-move]')).toBeNull();
    } finally {
      preferences.setConfirmMoves(false);
    }
  });

  it('drops a queued move when the player turns premoves off', () => {
    const preferences = TestBed.inject(Preferences);
    try {
      const { click, state, render } = setup();
      state({
        board: {
          fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
          turn: 'BLACK',
          halfmoveClock: 0,
          fullmoveNumber: 1,
        },
        moves: [opening.moves[0]],
      });
      click('[data-square="g1"]');
      click('[data-square="f3"]');
      preferences.setPremoves(false);
      render();
      state(opening);
      expect(transport.send).not.toHaveBeenCalledWith('MAKE_MOVE', expect.anything());
    } finally {
      preferences.setPremoves(true);
    }
  });

  it('shows what a rated game changed in both ratings and refreshes the header', () => {
    const refresh = vi
      .spyOn(TestBed.inject(SessionLifecycle), 'refreshUser')
      .mockReturnValue(of(null));
    const { element, state } = setup();
    state({ ...opening, rated: true });
    state({
      ...opening,
      rated: true,
      status: 'FINISHED',
      result: { winner: 'WHITE', reason: 'RESIGNATION' },
      ratingChanges: { white: 8, black: -8 },
      whitePlayer: { ...white, elo: 1008 },
    });
    expect(text(element, '[data-elo-change]')).toBe('Your rating: 1008+8');
    expect(text(element, '[data-seat="top"] .elo-change')).toBe('-8');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('plays a sound for each new move and for the end, not for the moves found on arrival', () => {
    const play = vi.spyOn(TestBed.inject(Sounds), 'play').mockImplementation(() => {});
    const { state } = setup();
    state({ ...opening });
    expect(play).not.toHaveBeenCalled();
    state({
      ...opening,
      moves: [
        ...opening.moves,
        {
          number: 3,
          playerId: 'me',
          from: 'd1',
          to: 'h5',
          notation: 'Qh5',
          fen: '',
          timestamp: '',
        },
      ],
    });
    expect(play).toHaveBeenLastCalledWith('move');
    state({ ...opening, status: 'FINISHED', result: { winner: 'BLACK', reason: 'RESIGNATION' } });
    expect(play).toHaveBeenLastCalledWith('end');
  });

  it('says "Your move" in the tab title while it is my turn', () => {
    const title = TestBed.inject(PageTitle);
    const { fixture, state } = setup();
    state();
    expect(title.status()).toBe('Your move');
    state({
      board: {
        fen: START.replace(' w ', ' b '),
        turn: 'BLACK',
        halfmoveClock: 0,
        fullmoveNumber: 1,
      },
    });
    expect(title.status()).toBeNull();
    state();
    fixture.destroy();
    expect(title.status()).toBeNull();
  });

  it('announces the last move to screen readers in words', () => {
    const { element, state } = setup();
    state(opening);
    expect(text(element, '[data-announcement]')).toBe('Black: Pawn to e5');
  });

  it('offers a rematch to a person with the same time control and rating', () => {
    const { element, state } = setup();
    state({
      ...opening,
      rated: true,
      status: 'FINISHED',
      result: { winner: 'WHITE', reason: 'RESIGNATION' },
    });
    (element.querySelector('[data-rematch]') as HTMLButtonElement).click();
    expect(challenges.send).toHaveBeenCalledWith('rival', {
      timeControl: { initialTime: 300_000, increment: 0 },
      rated: true,
    });
  });

  it('opens the analysis board on the final position and exports the game as PGN', async () => {
    const { element, state, fixture } = setup();
    const final = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';
    state({ ...opening, status: 'FINISHED', result: { winner: null, reason: 'DRAW_AGREEMENT' } });
    const analysis = [...element.querySelectorAll('a')].find((link) =>
      link.textContent?.includes('Analysis board'),
    );
    expect(decodeURIComponent(analysis?.getAttribute('href') ?? '')).toBe(`/board?fen=${final}`);
    const pgn = fixture.componentInstance.pgn();
    expect(pgn).toContain('[White "Ta2b"]');
    expect(pgn).toContain('[Result "1/2-1/2"]');
    expect(pgn).toContain('1. e4 e5 1/2-1/2');
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await fixture.componentInstance.copyPgn();
    expect(writeText).toHaveBeenCalledWith(pgn);
  });

  it('shows the invitation link while waiting for an opponent', () => {
    const { element, state } = setup();
    state({ status: 'WAITING', blackPlayer: null, clocks: null });
    expect(text(element, '#game-title')).toBe('Waiting for an opponent');
    expect((element.querySelector('.invite input') as HTMLInputElement).value).toContain(
      `/game/${id}`,
    );
    expect(text(element, '[data-seat="top"] .player')).toBe('Waiting for a player');
  });

  it('plays from the black side with the board turned around', () => {
    const { element, state } = setup();
    state({
      whitePlayer: { ...black, color: 'WHITE' },
      blackPlayer: { ...white, color: 'BLACK' },
    });
    expect(element.querySelector('.square')?.getAttribute('data-square')).toBe('h1');
    expect(text(element, '#game-title')).toBe("Opponent's turn");
  });

  it('reports a lost connection and reconnects on request', () => {
    const { element, render, button, state } = setup();
    state();
    transport.state.set('reconnecting');
    render();
    expect(text(element, '.connection')).toBe('Connection lost. Reconnecting…');
    transport.state.set('unavailable');
    render();
    button('Reconnect')!.click();
    expect(transport.connect).toHaveBeenCalledTimes(2);
    transport.state.set('connected');
    render();
    expect(element.querySelector('.connection')).toBeNull();
  });

  describe('as a spectator', () => {
    const third = { ...black, id: 'third', username: 'Third', color: 'BLACK' };

    it('watches instead when the server says this user has no seat', () => {
      const { element, render, state } = setup();
      events.next({ event: 'ERROR', data: { code: 'NOT_A_PLAYER' } });
      render();
      expect(transport.spectateGame).toHaveBeenCalledWith(id);
      expect(element.querySelector('[role="alert"]')).toBeNull();
      state({ whitePlayer: black, blackPlayer: third, spectatorCount: 1 });
      expect(text(element, '.eyebrow')).toBe('Spectating');
      expect(text(element, '#game-title')).toBe('White to move');
      expect(text(element, '[data-watchers]')).toBe('1 spectator watching');
      expect(element.querySelector('.square:not([aria-disabled="true"])')).toBeNull();
    });

    it('opens straight as a spectator from the live list and hides every player action', () => {
      query = { watch: '1' };
      const { element, state, button } = setup();
      expect(transport.spectateGame).toHaveBeenCalledWith(id);
      expect(transport.joinGame).not.toHaveBeenCalled();
      // Even the seated user, if they chose to watch, gets no player controls.
      state({ spectatorCount: 3 });
      expect(text(element, '#game-title')).toBe('White to move');
      expect(text(element, '[data-watchers]')).toBe('3 spectators watching');
      for (const label of ['Resign', 'Offer draw']) expect(button(label)).toBeUndefined();
      expect(element.querySelector('.square:not([aria-disabled="true"])')).toBeNull();
      expect(text(element, '[data-seat="bottom"] .player')).toBe('Ta2b (you)');
    });

    it('follows the moves and the end of the game, then leaves for the live list', () => {
      query = { watch: '1' };
      const { element, render, state, button } = setup();
      state({ whitePlayer: black, blackPlayer: third });
      events.next({
        event: 'MOVE_PLAYED',
        data: {
          gameId: id,
          move: { number: 1, playerId: 'rival', from: 'e2', to: 'e4', notation: 'e4', fen: '' },
          board: {
            fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
            turn: 'BLACK',
            halfmoveClock: 0,
            fullmoveNumber: 1,
          },
        },
      });
      render();
      expect(text(element, '.move-list li')).toContain('e4');
      expect(text(element, '#game-title')).toBe('Black to move');
      events.next({
        event: 'GAME_ENDED',
        data: { gameId: id, result: { winner: 'WHITE', reason: 'RESIGNATION' } },
      });
      render();
      expect(text(element, '#game-title')).toBe('White wins by resignation');
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      button('Stop watching')!.click();
      render();
      expect(transport.stopSpectating).toHaveBeenCalledWith(id);
      expect(navigate).toHaveBeenCalledWith(['/live']);
    });

    it('shows how many people watch to the players too', () => {
      const { element, state } = setup();
      state();
      expect(element.querySelector('[data-watchers]')).toBeNull();
      state({ spectatorCount: 2 });
      expect(text(element, '[data-watchers]')).toBe('2 spectators watching');
      expect(text(element, '.eyebrow')).toBe('Live game');
    });
  });

  it('leaves the game room when the page closes', () => {
    const { fixture } = setup();
    fixture.destroy();
    expect(transport.leaveGame).toHaveBeenCalledWith(id);
  });

  describe('against the bot', () => {
    const bot = {
      id: 'seat',
      username: 'Bot MEDIUM',
      avatarUrl: null,
      elo: null,
      color: 'BLACK',
      botDifficulty: 'MEDIUM',
    };

    it('names the bot, hides draw offers and shows it thinking after my move', () => {
      const { element, click, state, button } = setup();
      state({ blackPlayer: bot });
      expect(text(element, '[data-seat="top"] .player')).toBe('Computer · Medium');
      expect(button('Offer draw')).toBeUndefined();
      expect(element.querySelector('.thinking')).toBeNull();
      click('[data-square="g1"]');
      click('[data-square="f3"]');
      expect(text(element, '#game-title')).toBe('The bot is thinking…');
      expect(element.querySelector('.thinking')).not.toBeNull();
      events.next({
        event: 'MOVE_PLAYED',
        data: {
          gameId: id,
          move: { number: 1, playerId: 'me', from: 'g1', to: 'f3', notation: 'Nf3', fen: '' },
          board: {
            fen: 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1',
            turn: 'BLACK',
            halfmoveClock: 1,
            fullmoveNumber: 1,
          },
          clocks: { white: 300_000, black: 300_000 },
        },
      });
      events.next({
        event: 'MOVE_PLAYED',
        data: {
          gameId: id,
          move: { number: 2, playerId: 'seat', from: 'd7', to: 'd5', notation: 'd5', fen: '' },
          board: {
            fen: 'rnbqkbnr/ppp1pppp/8/3p4/8/5N2/PPPPPPPP/RNBQKB1R w KQkq d6 0 2',
            turn: 'WHITE',
            halfmoveClock: 0,
            fullmoveNumber: 2,
          },
          clocks: { white: 300_000, black: 299_000 },
        },
      });
      state({
        blackPlayer: bot,
        board: {
          fen: 'rnbqkbnr/ppp1pppp/8/3p4/8/5N2/PPPPPPPP/RNBQKB1R w KQkq d6 0 2',
          turn: 'WHITE',
          halfmoveClock: 0,
          fullmoveNumber: 2,
        },
        moves: [
          { number: 1, playerId: 'me', from: 'g1', to: 'f3', notation: 'Nf3', fen: '' },
          { number: 2, playerId: 'seat', from: 'd7', to: 'd5', notation: 'd5', fen: '' },
        ],
      });
      expect(text(element, '#game-title')).toBe('Your turn');
      expect(element.querySelector('.thinking')).toBeNull();
      expect(element.querySelector('[data-square="d5"]')?.classList).toContain('last-move');
      expect(text(element, '.move-list li')).toBe('Nf3d5');
    });

    it('offers a rematch against the same level with the colours swapped', () => {
      const { element, state } = setup();
      state({
        ...opening,
        blackPlayer: bot,
        status: 'FINISHED',
        result: { winner: 'BLACK', reason: 'CHECKMATE' },
      });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      (element.querySelector('[data-rematch]') as HTMLButtonElement).click();
      expect(api.createBot).toHaveBeenCalledWith({
        difficulty: 'MEDIUM',
        color: 'BLACK',
        timeControl: { initialTime: 300_000, increment: 0 },
      });
      expect(navigate).toHaveBeenCalledWith(['/game', 'next']);
    });

    it('shows the bot thinking first when I play black', () => {
      const { element, state } = setup();
      state({
        whitePlayer: { ...bot, color: 'WHITE' },
        blackPlayer: { ...white, color: 'BLACK' },
        botPending: true,
        botThinking: true,
      });
      expect(text(element, '#game-title')).toBe('The bot is thinking…');
      expect(element.querySelector('.square')?.getAttribute('data-square')).toBe('h1');
    });

    it('lets me ask the bot again after it failed', () => {
      api.resumeBot.mockReturnValueOnce(throwError(() => new Error('offline')));
      const { element, state, button, render } = setup();
      state({
        blackPlayer: bot,
        board: {
          fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
          turn: 'BLACK',
          halfmoveClock: 0,
          fullmoveNumber: 1,
        },
        botPending: true,
        botError: 'BOT_UNAVAILABLE',
      });
      expect(text(element, '#game-title')).toBe('The bot could not play');
      expect(element.querySelector('.thinking')).toBeNull();
      button('Ask the bot to play')!.click();
      render();
      expect(api.resumeBot).toHaveBeenCalledWith(id);
      expect(element.textContent).toContain('The bot is still unavailable.');
      api.resumeBot.mockReturnValueOnce(of({}));
      button('Ask the bot to play')!.click();
      render();
      expect(element.textContent).not.toContain('The bot is still unavailable.');
      state({ blackPlayer: bot, botError: null });
      expect(element.querySelector('.bot-failed')).toBeNull();
    });
  });
});
