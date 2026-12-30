import * as THREE from "three";

// Three.js recalcula la posición de TODOS los objetos en cada imagen, se vean o no y se muevan o no. Aquí:
//  · lo escondido (visible = false) duerme con todo lo que lleva dentro, y se pone al día al volver a verse;
//  · lo que no se ha movido desde la última vez no se recalcula.
// Vale para cualquier objeto, sin tener que marcarlo a mano.
type Lazy = THREE.Object3D & { _was?: Float64Array; _mom?: THREE.Object3D | null; _nap?: boolean };

THREE.Object3D.prototype.updateMatrixWorld = function (this: Lazy, force?: boolean) {
  if (!this.visible && this.parent !== null) {
    this._nap = true;
    return;
  }
  if (this._nap) (this._nap = false), (force = true);
  if (this.matrixAutoUpdate) {
    const p = this.position, q = this.quaternion, s = this.scale, w = (this._was ??= new Float64Array(10).fill(NaN));
    if (w[0] !== p.x || w[1] !== p.y || w[2] !== p.z || w[3] !== q.x || w[4] !== q.y || w[5] !== q.z || w[6] !== q.w || w[7] !== s.x || w[8] !== s.y || w[9] !== s.z) {
      w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q.x; w[4] = q.y; w[5] = q.z; w[6] = q.w; w[7] = s.x; w[8] = s.y; w[9] = s.z;
      this.updateMatrix();
    }
  }
  const mom = this.parent;
  if (this._mom !== mom) (this._mom = mom), (force = true); // ha cambiado de padre
  if (this.matrixWorldNeedsUpdate || force) {
    if (this.matrixWorldAutoUpdate === true) {
      if (mom === null) this.matrixWorld.copy(this.matrix);
      else this.matrixWorld.multiplyMatrices(mom.matrixWorld, this.matrix);
    }
    this.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const kids = this.children;
  for (let i = 0, l = kids.length; i < l; i++) kids[i].updateMatrixWorld(force);
};
