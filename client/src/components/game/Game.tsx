import { WarmScreen, Warmup } from "./Warmup";
import { SoldierFx } from "./SoldierFx";
import { CrabOverlay, CrabStage } from "./CrabScene";
import { IntroOverlay, IntroStage } from "./IntroScene";
import { Manholes } from "./Manholes";
import { PepinoLayer } from "./ActivistaEnemy";
import { SideTraffic } from "./SideTraffic";
import { MariscoLayer } from "./Mariscada";
import { PunkBikerLayer } from "./PunkBikers";
import { PlazaOverlay, PlazaStage } from "./PlazaStage";
import { GorilaLayer } from "./GorilaLayer";
import { FurgonetaLayer } from "./FurgonetaLayer";
import { DebugHooks, LayerSetup, LevelReveal } from "./DebugHooks";
import { BarrenoLayer } from "./Petarderos";
import { VfxManager } from "./Vfx";
import { GrabHUD } from "./GrabHUD";
import { DodgeHint } from "./DodgeHint";
import { Canvas } from "@react-three/fiber";
import { Fragment, Suspense, useMemo } from "react";
import { KeyboardControls } from "@react-three/drei";
import { Player } from "./Player";
import { Bullets } from "./Bullets";
import { Grenades } from "./Grenades";
import { Debris } from "./Debris";
import { FloatingScores } from "./FloatingScores";
import { Enemies } from "./Enemies";
import { BoothIndicator } from "./BoothIndicator";
import { PowerUps } from "./PowerUps";
import { ScrollingBackground } from "./ScrollingBackground";
import { StreetProps } from "./StreetProps";
import { CityLife } from "./CityLife";
import { useGfx } from "./gfx";
import { PartBatch } from "./partBatch";
import { ParkLife } from "./ParkLife";
import { GameManager } from "./GameManager";
import { Lights } from "./Lights";
import { Camera } from "./Camera";
import { HUD } from "./HUD";
import { BossHealthBar } from "./BossHealthBar";
import { LevelTransition } from "./LevelTransition";
import { StartTitle } from "./StartTitle";
import { MobileControls } from "./MobileControls";
import { DebugControls } from "./DebugControls";
import { PerfOverlay } from "./PerfOverlay";
import { SpeechManager } from "./SpeechManager";
import { Blockade } from "./Blockade";
import { Traffic } from "./Traffic";
import { CityToldos } from "./CityToldos";
import { GamepadControls } from "./GamepadControls";
import { SpeedTransition } from "./SpeedTransition";
import { AutoQuality, QualityKey, useQuality } from "./quality";
import { BarcelonaPostFX, BilbaoPostFX, RidePostFX, MadridPostFX, SantiagoPostFX, SevillaPostFX, ValenciaPostFX, WetStreet } from "./SantiagoFx";
import { BilbaoAmbience } from "./BilbaoFx";
import { RideStage } from "./RideStage";
import { RideHUD } from "./RideHUD";
import { useArcadeGame } from "@/lib/stores/useArcadeGame";
import { LevelSky } from "./LevelSky";
import * as THREE from "three";

// Evita tirones: al desmontar un enemigo, bala o efecto, React desechaba su material
// y three.js tiraba el shader en cuanto no quedaba ninguno igual. El siguiente que
// aparecía obligaba a recompilarlo en plena partida. Un material no ocupa memoria
// de la tarjeta (las texturas y geometrías se siguen liberando), así que conservamos
// los shaders compilados durante toda la sesión.
THREE.Material.prototype.dispose = function () {};

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
  shoot = "shoot",
  grenade = "grenade",
}

const keyMap = [
  { name: Controls.forward, keys: ["KeyW", "ArrowUp"] },
  { name: Controls.back, keys: ["KeyS", "ArrowDown"] },
  { name: Controls.left, keys: ["KeyA", "ArrowLeft"] },
  { name: Controls.right, keys: ["KeyD", "ArrowRight"] },
  { name: Controls.shoot, keys: ["Space"] },
  { name: Controls.grenade, keys: ["KeyG"] },
];

const isMobileDevice = () => {
  if (typeof window === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    window.innerWidth <= 1024;
};

export function Game() {
  const isMobile = useMemo(() => isMobileDevice(), []);
  const riding = useArcadeGame((s) => !!s.ride);
  const rideFrom = useArcadeGame((s) => s.ride?.from ?? 0);
  const basic = useQuality((s) => s.level >= 1);
  const level = useArcadeGame((s) => s.level), turn = useArcadeGame((s) => s.turn);
  const santiago = level === 1 && !riding;
  
  const dpr = useMemo(() => {
    if (isMobile) return [1, 1.5] as [number, number];
    return [1, 2] as [number, number];
  }, [isMobile]);
  
  const scale = useGfx((s) => s.scale);
  return (
    <>
      <QualityKey />
      <KeyboardControls map={keyMap}>
        <Canvas
          shadows={!isMobile}
          dpr={(Array.isArray(dpr) ? Math.min(Math.max(dpr[0], window.devicePixelRatio), dpr[1]) : dpr) * scale}
          camera={{
            position: [0, 12, -5],
            fov: 60,
            near: 0.1,
            far: 500,
          }}
          gl={{
            antialias: !isMobile,
            powerPreference: "high-performance",
            stencil: false,
            depth: true,
          }}
          frameloop="always"
        >
          <LevelSky />
          <DebugHooks />
          <LayerSetup />
          {!isMobile && <PerfOverlay />}
          
          <Lights />
          <AutoQuality mobile={isMobile} />
          <VfxManager />
          <SoldierFx />
          
          <Suspense fallback={null}>
            {riding ? (
              <>
                <RideStage key={rideFrom} />
                <Warmup key={`huida${rideFrom}`} riding />
              </>
            ) : (
              <Fragment key={turn}>
                <LevelReveal />
                <ScrollingBackground />
                <StreetProps />
                <PartBatch>
                  <CityLife />
                  <ParkLife />
                </PartBatch>
                <Player />
                <Suspense fallback={null}><IntroStage /></Suspense>
                <Suspense fallback={null}><CrabStage /></Suspense>
                <Manholes />
                <Bullets />
                <Grenades />
                <Debris />
                <Suspense fallback={null}>
                  <FloatingScores />
                </Suspense>
                <Enemies />
                <BoothIndicator />
                <Blockade />
                {santiago && <WetStreet quality={isMobile ? "low" : "high"} />}
                {level === 6 && !riding && <BilbaoAmbience level={6} />}
                <Traffic />
                <SideTraffic />
                <BarrenoLayer />
          <MariscoLayer />
          <PepinoLayer />
          <PunkBikerLayer />
          <GorilaLayer />
          <PlazaStage />
          <FurgonetaLayer />
                <CityToldos />
                <PowerUps />
                <GameManager />
                <Camera />
                <Warmup key={level} riding={false} />
              </Fragment>
            )}
          </Suspense>
          {santiago && !isMobile && <SantiagoPostFX />}
          {level === 2 && !riding && !isMobile && <MadridPostFX />}
          {level === 3 && !riding && !isMobile && !basic && <BarcelonaPostFX />}
          {riding && !isMobile && !basic && <RidePostFX key={`fx${rideFrom}`} from={rideFrom} />}
          {level === 4 && !riding && !isMobile && <ValenciaPostFX />}
          {level === 5 && !riding && !isMobile && <SevillaPostFX />}
          {level === 6 && !riding && !isMobile && <BilbaoPostFX />}
        </Canvas>
        
        <WarmScreen />
        <HUD />
        <IntroOverlay />
        <CrabOverlay />
        <PlazaOverlay />
        <BossHealthBar />
        <LevelTransition />
        <RideHUD />
        <GamepadControls />
        <DodgeHint />
        <GrabHUD />
        <SpeedTransition />
        <StartTitle />
        <MobileControls />
        <DebugControls />
        <SpeechManager />
      </KeyboardControls>
    </>
  );
}
