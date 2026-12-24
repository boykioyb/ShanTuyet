import world from '../../shared/world.json';

export const LAYERS = world.layers;

// canvas px per world unit for a layer
export const layerScale = (layer, cam, viewH) => layer.parallax * Math.pow(cam.zoom, layer.zoomK) * (cam.fit ?? 1) * (viewH / 1000);
