// src/continuum.ts
var e = /* @__PURE__ */ "Helix.Tidal Glass.Blue Hour.Copper Dunes.Opaline.Echo Chamber.Solaris.Viridian.Prism.Vesper Drive.Cloud Atlas.Silica.Bloom.Cinder.Highline.Frost Moon.Alloy.Orbitals.Lanterns.Cathedral.Aurora Borealis.Singularity.Earth at Night.Rain on Glass.Mercury Pool.Totality.Polar Night.Carina.Rose Titanium.Abyss.Iris.Jade Rings.Ember.Petal.Ion.Prismatic Sand.Afterglow.Inkfall.Chromatic Tide.Eventide.Ice Arches.Dawn Lake.Signal Rain.Rose Quartz.Halo Drift.Eclipse Bay.Ion Veil.Solar Loom.Black Pearl.Lunar Path.Mercury Arc.Pearl Lens.Blue Chrome.Penumbra.Quiet Orbit.Dark Meridian.Amber Fold.Rose Veil.Midnight Satin.Arctic Curtain.Jade Crown.Violet Drift.Ionic.Azure Fold.Celadon.Rosewater.Citrus.Iridescence.Umbra.Kepler.Saturn Blue.Pale Sun.Marsrise.Equinox.Mist Lake.Northern Fjord.Coral Dawn.Silent Peaks.Salt Flats.Last Light.Cobalt.Burnished Gold.Ice Petals.Malachite.Amethyst.Silk Road.Silver Wake.Moon Jelly.Indigo Current.Solar Wind.Sea Glass.After Midnight.Caustic.Petal Glass.Polar Arc.Obsidian Tide.Verdigris.Dune Line.Selene.Twin Suns.Ion Transit.Pearl Drift.Event Silk.Midnight Iris".split("."), t = /* @__PURE__ */ "#ae9aff.#efb0c5.#8aceff.#ffa479.#f0b2f6.#be99ff.#ff9f72.#7fdcc6.#cfd6ff.#ff87bc.#ffb5a1.#c9d49e.#df95fd.#ff7b5f.#80d7ec.#91d5fb.#b3c9df.#92bdff.#ff996f.#deb775.#64ffb9.#ffad62.#8ebfff.#7fe0ff.#b7cfef.#ffecc4.#978eff.#d481ff.#f58c74.#52dadc.#8a72ff.#20f5be.#fc7044.#f69ae3.#95c7ff.#f4a478.#f27873.#8aa7ff.#8cffdb.#9f8afe.#87cdff.#f4ae6e.#74c3ff.#f294cc.#9cdcff.#67deda.#81adff.#ffca6c.#bacbdf.#98b5ff.#9cdffc.#f9d8c5.#81adff.#ffc489.#b3cede.#fff3d4.#f6a778.#efa6c4.#88baff.#8bece0.#9ee8af.#c5adfc.#8fd6ff.#699fff.#78ffe1.#ff94ce.#ffb653.#b995ff.#b6cbff.#f9be70.#7eaaff.#eae4ff.#ff8668.#8bf4d6.#83c6ff.#72e3de.#ff9486.#afa4ff.#ffc886.#eb7eb0.#86abff.#ffd09d.#96ebff.#8bdfb5.#cda0ff.#f79f83.#cadcff.#68f9db.#9498ff.#ffaf71.#69cbff.#ed8cc6".split(".");
function n(t) {
	return typeof t != "number" || !Number.isInteger(t) || t < 1 ? 0 : (t - 1) % e.length + 1;
}
function r(e, t) {
	return (t ? [
		6,
		8,
		12,
		19,
		17
	] : [
		18,
		3,
		11,
		2,
		15
	])[e < 6 ? 0 : e < 10 ? 1 : e < 17 ? 2 : e < 21 ? 3 : 4];
}
var i = [
	"fps",
	"pace",
	"blur",
	"dim",
	"particles",
	"intensity",
	"cycle",
	"ink",
	"cursorFx",
	"reactive"
], a = {
	starredScenes: [],
	sceneProfiles: {}
};
function o(t) {
	let r = Array.isArray(t.starredScenes) ? [...new Set(t.starredScenes.filter((e) => e > 0 && n(e) === e))] : [], a = {};
	for (let n = 1; n <= e.length; n++) {
		let e = t.sceneProfiles?.[n];
		if (!e || typeof e != "object") continue;
		let r = {};
		for (let t of i) {
			let n = e[t];
			t === "ink" ? typeof n == "string" && /^($|#[0-9a-f]{6}$)/i.test(n) && (r.ink = n) : t === "cycle" || t === "cursorFx" || t === "reactive" ? typeof n == "boolean" && (r[t] = n) : typeof n == "number" && Number.isFinite(n) && (t === "fps" ? [
				15,
				24,
				30,
				60,
				90,
				120,
				144,
				165,
				240
			].includes(n) && (r.fps = n) : t === "pace" ? n >= .25 && n <= 3 && (r.pace = n) : Number.isInteger(n) && n >= 0 && n <= (t === "particles" ? 4 : t === "blur" ? 30 : 100) && (r[t] = n));
		}
		Object.keys(r).length && (a[n] = r);
	}
	return {
		starredScenes: r,
		sceneProfiles: a
	};
}
function s(e, t) {
	return e.scene === t && !e.sceneProfiles[t] ? e : {
		...e,
		...e.sceneProfiles[t],
		scene: t
	};
}
export { o as cleanStudio, t as colors, i as knobs, n as sceneId, s as sceneView, e as scenes, r as scheduled, a as studio };
