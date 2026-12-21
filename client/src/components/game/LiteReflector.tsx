/* eslint-disable @typescript-eslint/no-explicit-any */
// Copia de MeshReflectorMaterial (drei) con una optimización: el reflejo se vuelve a dibujar
// solo uno de cada `every` fotogramas (con su misma matriz, así no se desplaza). A 60 fps,
// con el desenfoque de los charcos, no se nota y ahorra la mitad del coste del reflejo, que
// es dibujar la escena entera otra vez.
import * as React from "react";
import { Plane, Vector3, Matrix4, Vector4, PerspectiveCamera, WebGLRenderTarget, DepthTexture, DepthFormat, UnsignedShortType, LinearFilter, HalfFloatType } from "three";
import { extend, useThree, useFrame } from "@react-three/fiber";
import { BlurPass } from "@react-three/drei/materials/BlurPass.js";
import { MeshReflectorMaterial as Impl } from "@react-three/drei/materials/MeshReflectorMaterial.js";

type Props = {
  mixBlur?: number; mixStrength?: number; resolution?: number; blur?: [number, number] | number; minDepthThreshold?: number; maxDepthThreshold?: number;
  depthScale?: number; depthToBlurRatioBias?: number; mirror?: number; distortion?: number; mixContrast?: number; reflectorOffset?: number; every?: number;
  [k: string]: any;
};

export const LiteReflectorMaterial = React.forwardRef<any, Props>(function LiteReflectorMaterial(
  { mixBlur = 0, mixStrength = 1, resolution = 256, blur = [0, 0], minDepthThreshold = 0.9, maxDepthThreshold = 1, depthScale = 0, depthToBlurRatioBias = 0.25, mirror = 0, distortion = 1, mixContrast = 1, reflectorOffset = 0, every = 2, ...props },
  ref,
) {
  extend({ LiteReflectorMaterialImpl: Impl });
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const bl = (Array.isArray(blur) ? blur : [blur, blur]) as [number, number];
  const hasBlur = bl[0] + bl[1] > 0;
  const materialRef = React.useRef<any>(null);
  React.useImperativeHandle(ref, () => materialRef.current, []);
  const [st] = React.useState(() => ({
    reflectorPlane: new Plane(), normal: new Vector3(), reflectorWorldPosition: new Vector3(), cameraWorldPosition: new Vector3(), rotationMatrix: new Matrix4(),
    lookAtPosition: new Vector3(0, 0, -1), clipPlane: new Vector4(), view: new Vector3(), target: new Vector3(), q: new Vector4(), textureMatrix: new Matrix4(),
    virtualCamera: new PerspectiveCamera(), frame: 0,
  }));
  const beforeRender = React.useCallback(() => {
    const parent = materialRef.current?.parent || materialRef.current?.__r3f?.parent;
    if (!parent) return false;
    const { reflectorPlane, normal, reflectorWorldPosition, cameraWorldPosition, rotationMatrix, lookAtPosition, clipPlane, view, target, q, textureMatrix, virtualCamera } = st;
    reflectorWorldPosition.setFromMatrixPosition(parent.matrixWorld);
    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    rotationMatrix.extractRotation(parent.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(rotationMatrix);
    reflectorWorldPosition.addScaledVector(normal, reflectorOffset);
    view.subVectors(reflectorWorldPosition, cameraWorldPosition);
    if (view.dot(normal) > 0) return false;
    view.reflect(normal).negate().add(reflectorWorldPosition);
    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);
    target.subVectors(reflectorWorldPosition, lookAtPosition).reflect(normal).negate().add(reflectorWorldPosition);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.far = camera.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
    textureMatrix.set(0.5, 0.0, 0.0, 0.5, 0.0, 0.5, 0.0, 0.5, 0.0, 0.0, 0.5, 0.5, 0.0, 0.0, 0.0, 1.0);
    textureMatrix.multiply(virtualCamera.projectionMatrix).multiply(virtualCamera.matrixWorldInverse).multiply(parent.matrixWorld);
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition).applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
    const pm = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + pm.elements[8]) / pm.elements[0];
    q.y = (Math.sign(clipPlane.y) + pm.elements[9]) / pm.elements[5];
    q.z = -1.0;
    q.w = (1.0 + pm.elements[10]) / pm.elements[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    pm.elements[2] = clipPlane.x;
    pm.elements[6] = clipPlane.y;
    pm.elements[10] = clipPlane.z + 1.0;
    pm.elements[14] = clipPlane.w;
    return true;
  }, [camera, reflectorOffset, st]);
  const [fbo1, fbo2, blurpass, reflectorProps] = React.useMemo(() => {
    const parameters = { minFilter: LinearFilter, magFilter: LinearFilter, type: HalfFloatType };
    const f1 = new WebGLRenderTarget(resolution, resolution, parameters);
    f1.depthBuffer = true;
    f1.depthTexture = new DepthTexture(resolution, resolution);
    f1.depthTexture.format = DepthFormat;
    f1.depthTexture.type = UnsignedShortType;
    const f2 = new WebGLRenderTarget(resolution, resolution, parameters);
    const bp = new BlurPass({ gl, resolution, width: bl[0], height: bl[1], minDepthThreshold, maxDepthThreshold, depthScale, depthToBlurRatioBias });
    const rp = {
      mirror, textureMatrix: st.textureMatrix, mixBlur, tDiffuse: f1.texture, tDepth: f1.depthTexture, tDiffuseBlur: f2.texture, hasBlur, mixStrength, minDepthThreshold,
      maxDepthThreshold, depthScale, depthToBlurRatioBias, distortion, mixContrast,
      "defines-USE_BLUR": hasBlur ? "" : undefined, "defines-USE_DEPTH": depthScale > 0 ? "" : undefined, "defines-USE_DISTORTION": undefined,
    };
    return [f1, f2, bp, rp];
  }, [gl, bl[0], bl[1], resolution, mirror, hasBlur, mixBlur, mixStrength, minDepthThreshold, maxDepthThreshold, depthScale, depthToBlurRatioBias, distortion, mixContrast, st]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(() => {
    // Solo uno de cada `every` fotogramas
    if (st.frame++ % every !== 0) return;
    const parent = materialRef.current?.parent || materialRef.current?.__r3f?.parent;
    if (!parent) return;
    parent.visible = false;
    const xr = gl.xr.enabled;
    const sh = gl.shadowMap.autoUpdate;
    if (beforeRender()) {
      gl.xr.enabled = false;
      gl.shadowMap.autoUpdate = false;
      gl.setRenderTarget(fbo1);
      gl.state.buffers.depth.setMask(true);
      if (!gl.autoClear) gl.clear();
      gl.render(scene, st.virtualCamera);
      if (hasBlur) blurpass.render(gl, fbo1, fbo2);
      gl.xr.enabled = xr;
      gl.shadowMap.autoUpdate = sh;
    }
    parent.visible = true;
    gl.setRenderTarget(null);
  });
  return React.createElement("liteReflectorMaterialImpl", { attach: "material", key: "key" + reflectorProps["defines-USE_BLUR"] + reflectorProps["defines-USE_DEPTH"], ref: materialRef, ...reflectorProps, ...props });
});
