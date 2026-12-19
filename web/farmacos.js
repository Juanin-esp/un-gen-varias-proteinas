// Se muestra una copia del ligando y las cadenas de su sitio de unión.
// La numeración de los tramos procede de la comparación de isoformas del gen.
const complejos = {
  BCL2L1: [
    { id: "2YXJ", nombre: "ABT-737", ligando: "N3C", cadenas: ["A"], resolucion: "2,20", especie: "Humano" },
    { id: "4QNQ", nombre: "Navitoclax (ABT-263)", ligando: "1XJ", cadenas: ["A"], resolucion: "2,30", especie: "Rata" }
  ],
  PKM: [
    { id: "4G1N", nombre: "Activador de PKM2", ligando: "NZT", cadenas: ["A", "B"], resolucion: "2,30", especie: "Humano" }
  ]
};

function contactosPDB(proteina, ligando, tramos) {
  const contactos = new Map();
  for (const a of proteina) {
    if (a.elem === "H") continue;
    const cerca = ligando.some(b => b.elem !== "H" &&
      (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 <= 16);
    if (cerca) {
      const clave = a.chain + ":" + a.resi;
      contactos.set(clave, {
        cadena: a.chain, numero: a.resi, nombre: a.resn,
        diferencial: tramos.some(([inicio, fin]) => inicio <= a.resi && a.resi <= fin)
      });
    }
  }
  return [...contactos.values()];
}

function prepararFarmacos(gen, tramos) {
  const lista = complejos[gen];
  if (!lista) return;
  el("farmacos").hidden = el("drug-link").hidden = false;
  const pkm = gen === "PKM";
  const panel = el("complexes");
  const botones = ["binding", "whole", "contacts"].map(el);
  const [sitio, general, mostrar] = botones;
  const magnesio = "#AD88FF", compuesto = "#FFC552";
  const colores = [[C.cds, "Proteína"], [compuesto, "Ligando"], [C.a, "Contacto"], [C.aOnly, "Contacto en " + rango(tramos)]];
  if (pkm) colores.push([magnesio, "Mg²⁺"]);
  el("drug-key").innerHTML = colores.map(par => clave(...par)).join("");
  let visor, modelo, seleccion, contactos, entrada, elegido;
  function enfocar(detalle) {
    pulsar(sitio, detalle);
    pulsar(general, !detalle);
    visor.setView([0, 0, 0, 0, 0, 0, 0, 1]);
    if (detalle) {
      visor.zoomTo(seleccion);
      visor.zoom(pkm ? 0.50 : 0.64);
    } else visor.zoomTo({chain: entrada.cadenas, hetflag: false});
  }
  function pintarComplejo() {
    visor.removeAllLabels();
    modelo.setStyle({}, {});
    modelo.setStyle({hetflag: false, chain: entrada.cadenas}, {cartoon: {color: C.cds, opacity: pkm && activo(sitio) ? 0.22 : 0.64}});
    modelo.setStyle(seleccion, {stick: {colorscheme: {prop: "elem", map: {C: compuesto, O: "#FF5562", N: "#637DFF", S: "#FFF277", Cl: "#75EA83", F: "#75EA83"}}, radius: 0.27}});
    modelo.setStyle({resn: "MG", chain: entrada.cadenas}, {sphere: {color: magnesio, radius: 1.25}});
    if (activo(mostrar)) {
      for (const c of contactos) {
        const sel = {chain: c.cadena, resi: c.numero, hetflag: false};
        const color = c.diferencial ? C.aOnly : C.a;
        visor.addStyle(sel, {stick: {color, radius: c === elegido ? 0.25 : 0.13}});
        if (c === elegido) {
          visor.addLabel(c.cadena + " · " + c.nombre + c.numero,
            {backgroundColor: "#0C1727", fontColor: color, fontSize: 14, borderThickness: 1, borderColor: color},
            {...sel, atom: "CA"});
        }
      }
    }
    visor.render();
  }
  function seleccionar(c) {
    elegido = c;
    [...el("residues").children].forEach((b, i) => pulsar(b, contactos[i] === elegido));
    pintarComplejo();
  }
  sitio.onclick = () => { enfocar(true); seleccionar(null); };
  general.onclick = () => { enfocar(false); seleccionar(null); };
  mostrar.onclick = () => { pulsar(mostrar, !activo(mostrar)); seleccionar(null); };

  async function cargar(ficha) {
    entrada = ficha;
    [...panel.children].forEach(b => pulsar(b, b.dataset.id === ficha.id));
    botones.forEach(b => b.disabled = true);
    el("drug-name").textContent = ficha.nombre;
    const cadenas = ficha.cadenas.length === 1 ? "Cadena A" : "Cadenas " + ficha.cadenas.join(" y ");
    el("drug-info").textContent = [ficha.especie, "Rayos X", ficha.resolucion + " Å",
      cadenas, "Ligando " + ficha.ligando + " (A)"].join(" · ");
    el("pdb").href = "https://www.rcsb.org/structure/" + ficha.id;
    el("pdb").textContent = "Ver " + ficha.id + " en RCSB PDB ↗";
    el("drug-result").textContent = "Cargando estructura local…";
    el("residues").replaceChildren();
    el("drug-note").textContent = "";
    visor?.clear();
    visor?.render();
    try {
      const pdb = await datos("drugs/" + ficha.id + ".pdb", "text");
      if (entrada !== ficha) return;
      visor ??= $3Dmol.createViewer(el("drug-view"), {backgroundAlpha: 0});
      modelo = visor.addModel(pdb, "pdb");
      seleccion = {chain: "A", resn: ficha.ligando, hetflag: true};
      contactos = contactosPDB(modelo.selectedAtoms({chain: ficha.cadenas, hetflag: false}),
        modelo.selectedAtoms(seleccion), tramos);
      if (!contactos.length) throw new Error("No se encontraron contactos.");
      const zona = contactos.filter(c => c.diferencial);
      const descripcion = pkm ? "El activador se sitúa entre dos cadenas de PKM2." :
        ficha.id === "4QNQ" ? "Este complejo de rata sirve como referencia para comparar las posiciones de Bcl-xL humana." :
        "Bcl-xS carece de parte de la región que contacta con ABT-737 en Bcl-xL. Esta estructura por sí sola no determina si Bcl-xS puede unirlo.";
      el("drug-result").textContent = `${zona.length} de ${contactos.length} residuos de contacto están en el tramo ${rango(tramos)}. ${descripcion}`;
      for (const c of contactos) {
        const boton = document.createElement("button");
        boton.textContent = c.cadena + "·" + c.nombre + c.numero;
        if (c.diferencial) boton.className = "diff";
        boton.onclick = () => {
          pulsar(mostrar, true);
          if (!activo(sitio)) enfocar(true);
          seleccionar(c === elegido ? null : c);
        };
        el("residues").append(boton);
      }
      el("drug-note").textContent = "Selecciona un residuo para localizarlo en 3D. Se cuenta cada residuo con al menos un átomo pesado a 4 Å o menos de un átomo pesado del ligando. Las barras finas indican contactos y las gruesas, el ligando.";
      pulsar(mostrar, true);
      enfocar(true);
      seleccionar(null);
      botones.forEach(b => b.disabled = false);
    } catch (error) {
      if (entrada === ficha) el("drug-result").textContent = "No se pudo mostrar el complejo. " + error.message;
    }
  }
  for (const ficha of lista) {
    const b = document.createElement("button");
    b.dataset.id = ficha.id;
    b.textContent = ficha.nombre + " · " + ficha.id;
    b.onclick = () => cargar(ficha);
    panel.append(b);
  }
  cargar(lista[0]);
}
