# Normas de rendimiento

Para que lo nuevo no vuelva a cargar el juego. Las rutas son de `client/src/components/game/` salvo que se diga otra cosa.

## Objetivos

| Qué | Límite |
|---|---|
| Dibujos por imagen en una ciudad, sin enemigos | unos 300 |
| Dibujos por imagen en la recta final | unos 750 (se carga la calle entera a propósito) |
| Objetos recalculados por imagen | menos de 1.000 |
| Trabajo de JavaScript por imagen | que no crezca con el número de enemigos |

## 1. Dibujar

- **Lo que no se mueve por dentro** (farola, banco, coche aparcado, vía) va en `<Fuse id="…">` (`fuse.tsx`). Se escribe pieza a pieza y se funde solo.
  - El mismo `id` es siempre el mismo dibujo. Si cambia el color o la forma, el color o la forma van en el `id`.
  - Dentro no puede haber `ref` ni nada animado. Lo que se mueva, fuera.
- **Gente, bicis, puestos y animales** se hacen con `<Part>` dentro de `<PartBatch>` (`partBatch.tsx`). Lo que se anima es siempre un `<group>`; la `<Part>` va quieta dentro.
- **Muchas copias iguales que se mueven** (gotas, palomas, casquillos): `InstancedMesh`.
- **Modelos con muchas piezas** hechos en código: `Builder` (`toonBuild.ts`).
- El contorno negro es otra malla: no se pone en lo que mide pocos píxeles.
- Geometrías y materiales se crean una vez, fuera del componente. Nunca `new THREE.Mesh…Material()` dentro del JSX.
- Lo pequeño y animado no sale en el reflejo de los charcos: capa `NO_REFLECT` (`noReflect.ts`).

## 2. Mover

- Lo que cambia a cada imagen (posición, giro, caída) se pone directamente en `useFrame` con un `ref`. **Nunca pasa por React.**
- Está prohibido `useArcadeGame()` sin selector: rehace el componente varias veces por imagen. Se usa `useArcadeGame((s) => s.level)`, y dentro de `useFrame`, `useArcadeGame.getState()`.
- Un selector que devuelve un objeto o una lista nueva necesita `useShallow`.
- Tampoco se seleccionan `enemies`, `bullets` ni `playerPosition` enteros para dibujar: solo el dato que de verdad cambia el dibujo (ejemplo: `Foe` en `Enemies.tsx`).
- Lo que no se usa se esconde con `visible = false`. Duerme con todo lo que lleva dentro (`client/src/lib/lazyMatrix.ts`).
- Quien cambie a mano `matrix` en vez de `position`, `quaternion` o `scale` tiene que poner `matrixAutoUpdate = false` y `matrixWorldNeedsUpdate = true`.

## 3. Aparecer al fondo (`reveal.ts`)

- Nada aparece de golpe a la vista.
- **La calle** se coloca por bloques más allá de la niebla (`slotsFor` en `CityLevel1.tsx`).
- **Lo que va y viene** se recoloca con `recycle(z, pz)` y sus materiales se marcan con `reveal(...)`.
- **Lo quieto que comparte material con algo que se mueve** usa `still(...)`.
- **Luces y brillos**: `fadeLate(...)`.
- **La meta es la excepción**: vehículo, barricada y calle se ven desde lejos (`SHOW_DISTANCE`, `openFog`, `asGoal`).

## 4. Nada se prepara en plena partida (`Warmup.tsx`)

- La gráfica prepara cada shader, textura y forma la primera vez que los ve, y eso da un tirón. Se hace con la pantalla tapada: al abrir el juego, en el cartel de cada nivel y al arrancar cada huida.
- **Todo lo nuevo que salga en mitad de la partida** (enemigo, poder, bala, explosión, vehículo) se añade a `Showroom`. Lo que ya está montado y escondido en la escena entra solo.
- No se encienden ni se apagan focos (`pointLight`, `spotLight`) durante la partida: al cambiar cuántos hay, se rehacen los shaders de toda la escena.

## 5. Ritmo (`client/src/lib/pace.ts`)

- Hay un solo `requestAnimationFrame`, que reparte las imágenes a ritmo constante. No se crean otros bucles.
- El movimiento se calcula siempre con el tiempo transcurrido (`delta`), nunca «tanto por imagen».
- En menús y pausa se va a unas 30 imágenes por segundo.

## 6. Luces y texturas

- Las farolas no son focos de verdad: se apuntan con `addLamp` (`lampLights.ts`).
- Una sola luz con sombra por nivel. Las sombras de lo quieto **no** se guardan aparte: medido el 30-12-2026, solo cuestan de 10 a 70 dibujos por imagen y el sol acompaña al jugador, así que habría que rehacerlas casi siempre.
- Texturas en `webp`, lo más pequeñas que se vean bien.

## Antes de dar algo por bueno

1. Mirar los dibujos por imagen con **Mayús + P**, en la ciudad más cargada (Bilbao) y en la recta final.
2. Comparar una captura de antes y otra de ahora con la misma calidad (**Mayús + Q** la cambia).
3. Probar el salto final de los 6 niveles.
