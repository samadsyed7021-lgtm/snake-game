import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Terminal, Cpu } from 'lucide-react';

// --- DUMMY AI MUSIC ---
const TRACKS = [
  {
    id: 1,
    title: "SYNTHETIC_DIRGE_V1.mp3",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    author: "SYS.AI_01"
  },
  {
    id: 2,
    title: "NEURAL_STATIC_04.wav",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    author: "SYS.AI_02"
  },
  {
    id: 3,
    title: "GHOST_IN_LATENCY.ogg",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    author: "SYS.AI_03"
  }
];

// --- SNAKE CONSTANTS ---
const GRID_SIZE = 20;
const INITIAL_SPEED = 120;
type Point = { x: number; y: number };
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const createFood = (snake: Point[]): Point => {
  let newFood: Point;
  let isOccupied = true;
  while (isOccupied) {
    newFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE)
    };
    isOccupied = snake.some(s => s.x === newFood.x && s.y === newFood.y);
  }
  return newFood!;
};

export default function App() {
  // AUDIO STATE
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // SNAKE STATE
  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }]);
  const [direction, setDirection] = useState<Direction>('RIGHT');
  const [food, setFood] = useState<Point>({ x: 15, y: 10 });
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  
  // Refs for game loop to avoid dependency issues
  const directionRef = useRef(direction);
  const snakeRef = useRef(snake);
  const gameOverRef = useRef(gameOver);
  const gameStartedRef = useRef(gameStarted);
  const lastUpdateRef = useRef(0);

  // Sync refs
  useEffect(() => { directionRef.current = direction; }, [direction]);
  useEffect(() => { snakeRef.current = snake; }, [snake]);
  useEffect(() => { gameOverRef.current = gameOver; }, [gameOver]);
  useEffect(() => { gameStartedRef.current = gameStarted; }, [gameStarted]);

  // AUDIO LOGIC
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio(TRACKS[currentTrackIndex].url);
      audioRef.current.loop = true; // Auto-loop single track, or we can handle "ended"
    } else {
      audioRef.current.src = TRACKS[currentTrackIndex].url;
    }
    
    const audio = audioRef.current;
    
    audio.ontimeupdate = () => {
      setProgress((audio.currentTime / audio.duration) * 100 || 0);
    };
    
    if (isPlaying) {
      audio.play().catch(e => console.warn("Autoplay blocked. User interaction required."));
    }
    
    return () => {
      audio.pause();
    };
  }, [currentTrackIndex]);

  useEffect(() => {
    if (audioRef.current) {
      isPlaying ? audioRef.current.play() : audioRef.current.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const togglePlay = () => setIsPlaying(!isPlaying);
  const nextTrack = () => {
    setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
    setIsPlaying(true);
  };
  const prevTrack = () => {
    setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setIsPlaying(true);
  };

  // SNAKE LOGIC
  const startGame = () => {
    setSnake([{ x: Math.floor(GRID_SIZE / 2), y: Math.floor(GRID_SIZE / 2) }]);
    setDirection('RIGHT');
    setScore(0);
    setGameOver(false);
    setGameStarted(true);
    setFood(createFood([{ x: Math.floor(GRID_SIZE / 2), y: Math.floor(GRID_SIZE / 2) }]));
  };

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Prevent default scrolling only for arrow keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }

    if (e.key === ' ' && (!gameStartedRef.current || gameOverRef.current)) {
      startGame();
      if (!isPlaying && !gameStartedRef.current) setIsPlaying(true); // Auto-play music on start
      return;
    }

    const currentDir = directionRef.current;
    switch (e.key) {
      case 'ArrowUp':
        if (currentDir !== 'DOWN') setDirection('UP');
        break;
      case 'ArrowDown':
        if (currentDir !== 'UP') setDirection('DOWN');
        break;
      case 'ArrowLeft':
        if (currentDir !== 'RIGHT') setDirection('LEFT');
        break;
      case 'ArrowRight':
        if (currentDir !== 'LEFT') setDirection('RIGHT');
        break;
    }
  }, [isPlaying]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const gameLoop = useCallback((timestamp: number) => {
    if (gameOverRef.current || !gameStartedRef.current) return;
    
    const speed = Math.max(INITIAL_SPEED - score * 2, 50); // Gets faster
    if (timestamp - lastUpdateRef.current > speed) {
      const s = snakeRef.current;
      const head = { ...s[0] };
      
      switch (directionRef.current) {
        case 'UP': head.y -= 1; break;
        case 'DOWN': head.y += 1; break;
        case 'LEFT': head.x -= 1; break;
        case 'RIGHT': head.x += 1; break;
      }

      // Check collision with walls
      if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
        setGameOver(true);
        return;
      }
      
      // Check collision with self
      if (s.some(segment => segment.x === head.x && segment.y === head.y)) {
        setGameOver(true);
        return;
      }

      const newSnake = [head, ...s];
      
      // Check food
      if (head.x === food.x && head.y === food.y) {
        setScore(sc => sc + 1);
        setFood(createFood(newSnake));
      } else {
        newSnake.pop(); // Remove tail
      }

      setSnake(newSnake);
      lastUpdateRef.current = timestamp;
    }
    
    requestAnimationFrame(gameLoop);
  }, [food, score]);

  useEffect(() => {
    let animationId: number;
    if (gameStarted && !gameOver) {
      animationId = requestAnimationFrame(gameLoop);
    }
    return () => cancelAnimationFrame(animationId);
  }, [gameStarted, gameOver, gameLoop]);

  return (
    <div className="min-h-screen w-full static-bg crt flex items-center justify-center p-4">
      {/* SCANLINE OVERLAY */}
      <div className="absolute inset-0 pointer-events-none z-50"></div>
      
      <div className="w-full max-w-5xl z-10 flex flex-col md:flex-row gap-8 items-center md:items-start justify-center">
        
        {/* LEFT PANEL : MUSIC PLAYER */}
        <div className="glitch-border w-full md:w-80 bg-[#0a0a0a] border-2 border-[#00FFFF] p-6 shadow-[0_0_20px_rgba(0,255,255,0.2)]">
          <div className="flex items-center gap-3 border-b-2 border-[#FF00FF] pb-4 mb-6">
            <Cpu className="text-[#FF00FF] w-8 h-8 animate-pulse" />
            <div>
              <h2 className="text-[#FF00FF] text-xl font-bold tracking-widest glitch" data-text="SYSTEM.AUDIO">SYSTEM.AUDIO</h2>
              <p className="text-[#00FFFF] text-xs uppercase opacity-70">Daemon Active</p>
            </div>
          </div>
          
          <div className="bg-black border border-[#00FFFF] p-4 mb-6 relative overflow-hidden">
            <div className="absolute inset-0 bg-[#00FFFF] opacity-5 pointer-events-none"></div>
            <p className="text-xs text-[#FF00FF] mb-1 font-bold">NOW_PLAYING</p>
            <div className="text-lg overflow-hidden whitespace-nowrap mb-2 relative">
              <span className="inline-block animate-[marquee_10s_linear_infinite]">{TRACKS[currentTrackIndex].title}</span>
            </div>
            <p className="text-xs opacity-60 flex justify-between">
              <span>BY: {TRACKS[currentTrackIndex].author}</span>
              <span>[{currentTrackIndex + 1}/{TRACKS.length}]</span>
            </p>
            
            {/* PROGRESS BAR */}
            <div className="w-full h-2 bg-[#111] border border-[#00FFFF] mt-4 overflow-hidden relative">
              <div 
                className="h-full bg-[#FF00FF] transition-all duration-300 ease-linear shadow-[0_0_10px_#FF00FF]"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>

          <div className="flex justify-between items-center mb-6">
            <button onClick={prevTrack} className="p-2 border border-[#00FFFF] hover:bg-[#00FFFF] hover:text-black transition-colors">
              <SkipBack className="w-5 h-5" />
            </button>
            <button onClick={togglePlay} className="p-3 border-2 border-[#FF00FF] hover:bg-[#FF00FF] hover:text-black transition-colors shadow-[0_0_10px_rgba(255,0,255,0.5)]">
               {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
            </button>
            <button onClick={nextTrack} className="p-2 border border-[#00FFFF] hover:bg-[#00FFFF] hover:text-black transition-colors">
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-between border-t border-[#333] pt-4">
             <span className="text-xs tracking-widest">VOL.SYS</span>
             <button onClick={() => setIsMuted(!isMuted)} className="hover:text-[#FF00FF] transition-colors">
               {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
             </button>
          </div>
        </div>

        {/* RIGHT PANEL : SNAKE TERMINAL */}
        <div className="flex-1 glitch-border w-full bg-[#050505] border-2 border-[#FF00FF] p-6 shadow-[0_0_30px_rgba(255,0,255,0.15)]">
          <div className="flex justify-between items-end border-b-2 border-[#00FFFF] pb-4 mb-6">
            <div className="flex items-center gap-3">
              <Terminal className="text-[#00FFFF] w-8 h-8" />
              <h1 className="text-3xl font-bold text-[#00FFFF] glitch" data-text="SERPENT_EXEC">SERPENT_EXEC</h1>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#FF00FF]">SCORE_VAL</p>
              <p className="text-3xl font-bold leading-none">{String(score).padStart(4, '0')}</p>
            </div>
          </div>

          <div className="relative aspect-square w-full max-w-md mx-auto border-2 border-dotted border-[#00FFFF] bg-black p-1">
            {!gameStarted && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-20 text-center p-4">
                <h2 className="text-2xl text-[#FF00FF] mb-4 animate-pulse">SYSTEM STANDBY</h2>
                <p className="text-sm mb-6">PRESS [SPACE] TO INITIALIZE</p>
                <button 
                  onClick={startGame}
                  className="px-6 py-2 border border-[#00FFFF] hover:bg-[#00FFFF] hover:text-black transition-all"
                >
                  BOOT SEQUENCE
                </button>
              </div>
            )}
            
            {gameOver && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 z-20 text-center p-4">
                <h2 className="text-3xl text-red-500 mb-2 glitch" data-text="FATAL_ERROR">FATAL_ERROR</h2>
                <p className="text-sm text-[#FF00FF] mb-6">COLLISION DETECTED</p>
                <div className="text-lg bg-[#111] border border-[#00FFFF] p-2 px-6 mb-6">
                  FINAL SCORE: {score}
                </div>
                <button 
                  onClick={startGame}
                  className="px-6 py-2 border border-[#FF00FF] hover:bg-[#FF00FF] hover:text-black transition-all"
                >
                  REBOOT CORE
                </button>
              </div>
            )}

            {/* GAME GRID */}
            <div 
              className="w-full h-full grid bg-[#050505]"
              style={{
                gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${GRID_SIZE}, minmax(0, 1fr))`
              }}
            >
              {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => {
                const x = i % GRID_SIZE;
                const y = Math.floor(i / GRID_SIZE);
                
                const isSnake = snake.some(s => s.x === x && s.y === y);
                const isHead = snake[0].x === x && snake[0].y === y;
                const isFood = food.x === x && food.y === y;

                return (
                  <div 
                    key={i} 
                    className={`
                      w-full h-full border-[0.5px] border-[#111]
                      ${isHead ? 'bg-[#FF00FF] shadow-[0_0_10px_#FF00FF] z-10' : ''}
                      ${isSnake && !isHead ? 'bg-[#00FFFF] opacity-80' : ''}
                      ${isFood ? 'bg-[#00FFFF] animate-pulse shadow-[0_0_8px_#00FFFF]' : ''}
                    `}
                  >
                    {isFood && (
                      <div className="w-full h-full flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-white shadow-md"></div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          
          <div className="mt-6 flex justify-between items-center text-xs opacity-50">
             <span>CONTROLS: ARROW_KEYS</span>
             <span>SYS_VER: 0.9.1a</span>
          </div>
        </div>
      </div>
    </div>
  );
}
