// app.js - State Management and UI Logic

let state = {
  step: 1,
  totalSteps: 8,
  design: 'Lisa',
  size: 'Carta',
  colors: {},
  corners: { count: '0', color: 'dorado' },
  logo: { type: 'none', text: 'Escudo Nacional', color: 'dorado', imageUrl: null },
  names: { type: 'none', single: '', count: 0, file: null, copied: '', list: [] },
  quantity: 1
};

let cart = [];
let customerName = '';


// Map text colors
const TEXT_COLORS = {
  'dorado': '#d4af37',
  'plata': '#e0e0e0',
  'natural': 'rgba(0,0,0,0.5)'
};

document.addEventListener('DOMContentLoaded', () => {
  initWizard();
  initListeners();
  renderColorSelectors();
  updatePreview();
  updateSummary();
  // Callback: cuando Firestore entregue los materiales, re-renderiza selectores
  window.onMaterialesLoaded = () => {
    renderColorSelectors();
    updatePreview();
  };
});

function initWizard() {
  document.getElementById('btn-next').addEventListener('click', goNext);
  document.getElementById('btn-prev').addEventListener('click', goPrev);
  updateWizardUI();
}

function goNext() {
  if (state.step < state.totalSteps) {
    state.step++;
    updateWizardUI();
  }
}

function goPrev() {
  if (state.step > 1) {
    state.step--;
    updateWizardUI();
  }
}

function updateWizardUI() {
  // Update step views
  document.querySelectorAll('.step').forEach(el => {
    el.classList.remove('active');
    if (parseInt(el.getAttribute('data-step')) === state.step) {
      el.classList.add('active');
    }
  });

  // Update Buttons
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');

  btnPrev.classList.toggle('hidden', state.step === 1);
  btnNext.classList.toggle('hidden', state.step >= 7);

  // Update progress
  document.getElementById('current-step-num').textContent = state.step;
  const progressPercent = ((state.step - 1) / (state.totalSteps - 1)) * 100;
  document.getElementById('progress-fill').style.width = `${progressPercent}%`;
}

function initListeners() {
  // Design selection
  document.getElementsByName('design').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.design = e.target.value;
      // Reset colors based on new design
      state.colors = {};
      DESIGNS_CONFIG[state.design].slots.forEach(slot => {
        let defaultPalette = slot.source === 'FOIL_COLORS' ? FOIL_COLORS : AVAILABLE_COLORS;
        state.colors[slot.id] = defaultPalette[0].hex;
      });
      renderColorSelectors();
      updatePreview();
      updateSummary();
    });
  });

  // Size Selection
  document.getElementsByName('size').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.size = e.target.value;
      updatePreview();
      updateSummary();
    });
  });

  // Corners Selection
  document.getElementsByName('corners_count').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.corners.count = e.target.value;
      document.getElementById('corner-color-group').classList.toggle('hidden', state.corners.count === "0");
      updatePreview();
      updateSummary();
    });
  });

  document.getElementsByName('corners_color').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.corners.color = e.target.value;
      updatePreview();
      updateSummary();
    });
  });

  // Logo Selection
  document.getElementsByName('logo_type').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.logo.type = e.target.value;
      if (state.logo.type === 'existing' && !state.logo.text) {
        state.logo.text = document.getElementById('logo_select').value;
      }
      document.getElementById('logo-existing-group').classList.toggle('hidden', state.logo.type !== 'existing');
      document.getElementById('logo-image-group').classList.toggle('hidden', state.logo.type !== 'image');
      document.getElementById('logo-color-group').classList.toggle('hidden', state.logo.type === 'none');
      updatePreview();
      updateSummary();
    });
  });

  document.getElementById('logo_select').addEventListener('change', (e) => {
    state.logo.text = e.target.value;
    updatePreview();
    updateSummary();
  });

  document.getElementsByName('logo_color').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.logo.color = e.target.value;
      updatePreview();
      updateSummary();
    });
  });

  document.getElementById('logo_file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      state.logo.imageUrl = URL.createObjectURL(file);
    } else {
      state.logo.imageUrl = null;
    }
    updatePreview();
    updateSummary();
  });

  // Names Selection
  document.getElementsByName('name_type').forEach(radio => {
    radio.addEventListener('change', (e) => {
      state.names.type = e.target.value;
      document.getElementById('name-one-group').classList.toggle('hidden', state.names.type !== 'one');
      document.getElementById('name-file-group').classList.toggle('hidden', state.names.type !== 'file');
      document.getElementById('name-copy-group').classList.toggle('hidden', state.names.type !== 'copy');

      if (state.names.type === 'one') state.names.count = state.names.single.trim() !== '' ? 1 : 0;
      else if (state.names.type === 'copy') {
        const lines = state.names.copied.split(/\r\n|\n/).filter(l => l.trim().length > 0);
        state.names.count = lines.length;
      }
      updateSummary();
    });
  });

  document.getElementById('single_name').addEventListener('input', (e) => {
    state.names.single = e.target.value;
    state.names.count = e.target.value.trim() !== '' ? 1 : 0;
    state.names.list = state.names.single.trim() !== '' ? [state.names.single.trim()] : [];
    updateSummary();
  });

  document.getElementById('copy_names').addEventListener('input', (e) => {
    state.names.copied = e.target.value;
    const lines = state.names.copied.split(/\r\n|\n/).filter(line => line.trim().length > 0);
    state.names.count = lines.length;
    state.names.list = lines;
    document.getElementById('names-copy-count').innerHTML = `<strong>${state.names.count}</strong> nombres pegados.`;
    updateSummary();
  });

  document.getElementById('names_file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      state.names.file = file.name;
      const reader = new FileReader();
      reader.onload = function (evt) {
        const text = evt.target.result;
        // Split by lines, ignoring empty ones
        const lines = text.split(/\r\n|\n/).filter(line => line.trim().length > 0);
        state.names.count = lines.length;
        state.names.list = lines;
        document.getElementById('names-count').innerHTML = `Se identificaron <strong>${state.names.count}</strong> nombres válidos en el archivo.`;
        updateSummary();
      };
      reader.readAsText(file);
    } else {
      state.names.file = null;
      state.names.count = 0;
      state.names.list = [];
      document.getElementById('names-count').innerHTML = '';
      updateSummary();
    }
  });

  // Quantity
  document.getElementById('order_quantity').addEventListener('input', (e) => {
    state.quantity = parseInt(e.target.value) || 1;
    updateSummary();
  });

  // Exports
  document.getElementById('btn-add-cart-another').addEventListener('click', () => addToCart(false));
  document.getElementById('btn-add-cart-checkout').addEventListener('click', () => addToCart(true));

  const customerNameInput = document.getElementById('customer_name');
  const btnSubmit = document.getElementById('btn-submit');

  customerNameInput.addEventListener('input', (e) => {
    customerName = e.target.value.trim();
  });

  btnSubmit.addEventListener('click', enviarOrdenFinal);
}

// Devuelve materiales dinámicos filtrados por tipo de slot
function getMaterialesByTipo(tipo) {
  const cache = window.materialesCache || [];
  return cache.filter(m => Array.isArray(m.tipo) && m.tipo.includes(tipo));
}

function renderColorSelectors() {
  const container = document.getElementById('color-selectors-container');
  container.innerHTML = '';
  const slots = DESIGNS_CONFIG[state.design].slots;

  slots.forEach((slot) => {
    const group = document.createElement('div');
    group.className = 'color-slot';
    const title = document.createElement('h4');
    title.textContent = slot.name;
    group.appendChild(title);

    const optionsContainer = document.createElement('div');
    optionsContainer.className = 'color-options';

    const mats = getMaterialesByTipo(slot.id);
    const useDynamic = mats.length > 0;
    const items = useDynamic
      ? mats
      : (slot.source === 'FOIL_COLORS' ? FOIL_COLORS : AVAILABLE_COLORS).map(c => ({
          id: c.hex, nombre: c.name, hex: c.hex, imagenUrl: null
        }));

    const currentVal = state.colors[slot.id];
    const currentId  = typeof currentVal === 'object' ? currentVal?.id : currentVal;

    if (!currentId && items.length > 0) {
      state.colors[slot.id] = useDynamic
        ? { id: items[0].id, nombre: items[0].nombre, hex: items[0].hex || null, imagenUrl: items[0].imagenUrl }
        : items[0].hex;
    }

    items.forEach(item => {
      const label = document.createElement('label');
      label.style.cssText = 'display:flex; flex-direction:column; align-items:center; gap:0.3rem; cursor:pointer;';

      const input = document.createElement('input');
      input.type  = 'radio';
      input.name  = `color_${slot.id}`;
      input.value = item.id;
      const selId = currentId || (items[0]?.id);
      if (selId === item.id) input.checked = true;

      input.addEventListener('change', () => {
        state.colors[slot.id] = useDynamic
          ? { id: item.id, nombre: item.nombre, hex: item.hex || null, imagenUrl: item.imagenUrl }
          : item.hex;
        updatePreview();
        updateSummary();
      });

      const swatch = document.createElement('div');
      if (item.imagenUrl) {
        swatch.className = 'mat-swatch';
        swatch.style.backgroundImage = `url('${item.imagenUrl}')`;
      } else {
        swatch.className = 'swatch';
        swatch.style.background = item.hex || '#888';
      }
      swatch.title = item.nombre;

      const nameEl = document.createElement('span');
      nameEl.className = 'info-text';
      nameEl.textContent = item.nombre;
      nameEl.style.cssText = 'font-size:0.7rem; text-align:center; max-width:60px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';

      label.appendChild(input);
      label.appendChild(swatch);
      label.appendChild(nameEl);
      optionsContainer.appendChild(label);
    });

    group.appendChild(optionsContainer);
    container.appendChild(group);
  });
}

function updatePreview() {
  const container = document.getElementById('svg-container');
  // Extraer valores HEX para el SVG
  const svgColors = {};
  Object.entries(state.colors).forEach(([key, val]) => {
    svgColors[key] = typeof val === 'object' ? (val.hex || '#888888') : val;
  });
  const baseSVG    = DESIGNS_CONFIG[state.design].renderSVG(svgColors);
  const cornersSVG = CORNERS_CONFIG.renderSVG(state.corners.count, state.corners.color);
  container.innerHTML = baseSVG + cornersSVG;
  if (state.size === 'Carta') { container.style.aspectRatio = '24 / 32'; }
  else                        { container.style.aspectRatio = '25.5 / 36'; }
  document.querySelectorAll('.preview-logo-text, .preview-logo-image').forEach(el => el.remove());
}

// Convierte cualquier valor de color (HEX legacy o {id,nombre} dinámico) a nombre legible
function mapColorToName(colorVal) {
  if (!colorVal) return '';
  if (typeof colorVal === 'object') return colorVal.nombre || '';
  const found = AVAILABLE_COLORS.find(c => c.hex === colorVal) || FOIL_COLORS.find(c => c.hex === colorVal);
  return found ? found.name : colorVal;
}
function mapColorHexToName(hex) { return mapColorToName(hex); }

function updateSummary() {
  const list = document.getElementById('summary-list');
  list.innerHTML = '';

  const addRow = (label, value) => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${label}</span><span>${value}</span>`;
    list.appendChild(li);
  };

  addRow('Diseño:', state.design);
  addRow('Tamaño:', state.size);

  // Colors
  const slots = DESIGNS_CONFIG[state.design].slots;
  slots.forEach(slot => {
    addRow(`- ${slot.name}:`, mapColorToName(state.colors[slot.id]));
  });

  // Corners
  addRow('Esquineros:', state.corners.count === '0' ? 'Sin esquineros' : `${state.corners.count} (${state.corners.color})`);

  // Logo
  let logoLabel = 'Sin logotipo';
  if (state.logo.type === 'existing') logoLabel = `${state.logo.text} (Grabado: ${state.logo.color})`;
  if (state.logo.type === 'image') logoLabel = state.logo.imageUrl ? `Logotipo subido (Grabado: ${state.logo.color})` : 'Pendiente subir logotipo';
  addRow('Logotipo:', logoLabel);

  // Names
  let namesLabel = 'Sin nombres';
  if (state.names.type === 'one') namesLabel = state.names.single ? '1 nombre' : 'Falta nombre';
  if (state.names.type === 'file') namesLabel = `${state.names.count} nombres (Archivo)`;
  if (state.names.type === 'copy') namesLabel = `${state.names.count} nombres (Pegados)`;
  addRow('Nombres Personalizados:', namesLabel);

  // Quantity
  addRow('<strong>Cantidad Total:</strong>', `<strong>${state.quantity}</strong>`);
}

function addToCart(goToCheckout) {
  if (!state.design || !state.size) {
    alert("Faltan datos del modelo");
    return;
  }

  // Deep clone current state
  const item = JSON.parse(JSON.stringify(state));
  cart.push(item);

  // Update cart mini summary
  document.getElementById('cart-summary').classList.remove('hidden');
  document.getElementById('cart-items-count').textContent = cart.length;
  const totalQty = cart.reduce((acc, curr) => acc + curr.quantity, 0);
  document.getElementById('cart-total-qty').textContent = totalQty;

  // Render checkout list
  renderCheckoutCart();

  // Reset basic form elements visually
  document.getElementById('order_quantity').value = 1;
  document.getElementById('single_name').value = '';
  document.getElementById('copy_names').value = '';
  document.getElementById('names_file').value = '';
  document.getElementById('names-count').innerHTML = '';
  document.getElementById('names-copy-count').innerHTML = '';
  document.getElementById('logo_file').value = '';

  // Reset logic state
  state.design = 'Lisa';
  state.size = 'Carta';
  state.colors = {};
  state.corners = { count: '0', color: 'dorado' };
  state.logo = { type: 'none', text: 'Escudo Nacional', color: 'dorado', imageUrl: null };
  state.names = { type: 'none', single: '', count: 0, file: null, copied: '', list: [] };
  state.quantity = 1;

  // Restore Default radio/select DOM states based on reset
  document.querySelector('input[name="design"][value="Lisa"]').checked = true;
  document.querySelector('input[name="size"][value="Carta"]').checked = true;
  document.querySelector('input[name="corners_count"][value="0"]').checked = true;
  document.querySelector('input[name="corners_color"][value="dorado"]').checked = true;
  document.querySelector('input[name="logo_type"][value="none"]').checked = true;
  document.querySelector('input[name="logo_color"][value="dorado"]').checked = true;
  document.querySelector('input[name="name_type"][value="none"]').checked = true;

  // Hide conditional panels
  document.getElementById('corner-color-group').classList.add('hidden');
  document.getElementById('logo-existing-group').classList.add('hidden');
  document.getElementById('logo-image-group').classList.add('hidden');
  document.getElementById('logo-color-group').classList.add('hidden');
  document.getElementById('name-one-group').classList.add('hidden');
  document.getElementById('name-copy-group').classList.add('hidden');
  document.getElementById('name-file-group').classList.add('hidden');

  renderColorSelectors();
  updatePreview();
  updateSummary();

  // Go to step 1 or 8
  if (goToCheckout) {
    state.step = 8;
  } else {
    state.step = 1;
    alert("Modelo añadido a la orden. Tu configurador ha sido reestablecido en limpio para que comiences a armar un modelo distinto de forma independiente.");
  }
  updateWizardUI();
}

function renderCheckoutCart() {
  const list = document.getElementById('checkout-cart-list');
  list.innerHTML = '';
  cart.forEach((item, index) => {
    let li = document.createElement('li');
    li.style.cssText = "padding:0.75rem 0; border-bottom:1px solid #eee; display:flex; justify-content:space-between; align-items:center;";
    li.innerHTML = `
      <span style="font-weight:500;">Modelo ${index + 1}: <span style="font-weight:400; color:#555;">${item.design} / ${item.size}</span></span>
      <span style="font-weight:600; color:var(--primary);">${item.quantity} pieza(s)</span>
    `;
    list.appendChild(li);
  });
}

function generateClientOrderText() {
  let content = "==================================================\n";
  content += "                 SANTOYO HNOS.\n";
  content += "                ORDEN DE PEDIDO\n";
  content += "==================================================\n\n";

  content += "[ DATOS DE LA ORDEN ]\n";
  content += `> FECHA:   ${new Date().toLocaleDateString()}\n`;
  content += `> CLIENTE: ${customerName.toUpperCase()}\n\n`;

  let grandTotal = 0;

  cart.forEach((item, index) => {
    content += "--------------------------------------------------\n";
    content += `[ MODELO ${index + 1} ]\n\n`;

    content += `> DISEÑO:  ${item.design.toUpperCase()}\n`;
    content += `> TAMAÑO:  ${item.size.toUpperCase()}\n\n`;

    content += "> MATERIALES Y COLORES:\n";
    const slots = DESIGNS_CONFIG[item.design].slots;
    slots.forEach(slot => {
      content += `  - ${slot.name}: ${mapColorToName(item.colors[slot.id])}\n`;
    });
    content += "\n";

    content += "> ESQUINEROS:\n";
    content += `  - ${item.corners.count === '0' ? 'Sin esquineros' : item.corners.count + ' esquineros metálico(s) color ' + item.corners.color.toUpperCase()}\n\n`;

    content += "> LOGOTIPO:\n";
    if (item.logo.type === 'existing') {
      content += `  - ${item.logo.text} (Color de grabado: ${item.logo.color.toUpperCase()})\n`;
    } else if (item.logo.type === 'image') {
      content += `  - Logotipo aportado por el cliente (Color de grabado: ${item.logo.color.toUpperCase()})\n`;
    } else {
      content += `  - Sin logotipo\n`;
    }
    content += "\n";

    content += "> NOMBRES PERSONALIZADOS:\n";
    if (item.names.type === 'one') {
      content += `  - 1 nombre: "${item.names.single}"\n`;
    } else if (item.names.type === 'copy') {
      content += `  - ${item.names.count} nombres (enviados como texto pegado)\n`;
    } else if (item.names.type === 'file') {
      content += `  - ${item.names.count} nombres (enviados en archivo adjunto)\n`;
    } else {
      content += `  - Sin nombres adicionales\n`;
    }
    content += "\n";

    content += `> CANTIDAD DE ESTE MODELO: ${item.quantity} PIEZA(S)\n`;
    grandTotal += item.quantity;
  });

  content += "--------------------------------------------------\n";
  content += "[ RESUMEN GENERAL ]\n\n";
  content += `> TOTAL DE MODELOS DISTINTOS: ${cart.length}\n`;
  content += `> CANTIDAD TOTAL DE CARPETAS: ${grandTotal} PIEZA(S)\n\n`;

  content += "==================================================\n";
  content += "           ¡Gracias por su preferencia!\n";
  content += "==================================================\n";

  return content;
}

async function enviarOrdenFinal() {
  console.log("Enviando orden final...");
  if (cart.length === 0) {
    alert("No hay modelos en la orden");
    return;
  }

  const cliente = document.getElementById("customer_name").value.trim();

  if (!cliente) {
    alert("Ingresa el nombre del cliente");
    return;
  }

  // Generar folio
  const folio = "SH-" + Date.now();

  // Total piezas
  let totalPiezas = 0;

  // Construir modelos
  const modelos = cart.map((item, i) => {
    totalPiezas += item.quantity;

    const slots = DESIGNS_CONFIG[item.design].slots;
    // Guardar colores como {id, nombre} para materiales dinámicos, o string para legacy
    const colores = slots.map(slot => {
      const cv = item.colors[slot.id];
      if (!cv) return null;
      if (typeof cv === 'object') return { id: cv.id, nombre: cv.nombre };
      return mapColorToName(cv);
    }).filter(Boolean);

    return {
      modelo: i + 1,
      diseno: item.design,
      tamano: item.size,
      colores,
      esquineros: item.corners.count === '0' ? 'Sin esquineros' : item.corners.count + " " + item.corners.color,
      logo: {
        tipo: item.logo.type === 'existing' ? item.logo.text : item.logo.type,
        color: item.logo.color || 'none'
      },
      cantidad: item.quantity,
      nombres: item.names.list || []
    };
  });

  // Orden de producción
  let produccion = "";

  cart.forEach((item, i) => {
    const slots = DESIGNS_CONFIG[item.design].slots;
    const c1 = slots[0] ? mapColorHexToName(item.colors[slots[0].id]) : "";
    const c2 = slots[1] ? mapColorHexToName(item.colors[slots[1].id]) : "";
    const c3 = slots[2] ? mapColorHexToName(item.colors[slots[2].id]) : "";

    produccion += `
Modelo ${i + 1}
Diseño: ${item.design}
Tamaño: ${item.size}

Cortar:
- ${item.quantity} piezas ${c1}
${c2 ? "- " + item.quantity + " piezas " + c2 : ""}
${c3 ? "- " + item.quantity + " piezas " + c3 : ""}

Extras:
- Esquineros: ${item.corners.count === '0' ? 'Ninguno' : item.corners.count + " " + item.corners.color}
- Logotipo: ${item.logo.type === 'existing' ? item.logo.text : item.logo.type}
- Nombres: ${item.names.count}

-------------------
`;
  });

  // Datos finales
  const data = {
    secret: "CLAVE_SECRETA_123",
    folio: folio,
    cliente: cliente,
    totalModelos: cart.length,
    totalPiezas: totalPiezas,
    modelos: modelos,
    produccion: produccion,
    ticket_texto: generateClientOrderText(),
    fecha: new Date().toISOString(),
    estado: "pendiente"
  };

  try {
    const btn = document.getElementById('btn-submit');
    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = "Enviando al sistema...";

    if (typeof window.enviarPedidoFirebase === 'function') {
      await window.enviarPedidoFirebase(data);
    } else {
      // Si el script de Firebase no ha cargado explícitamente se emula
      console.log("Simulando envío a Firebase:", data);
      alert("✅ Orden generada (Simulación al no detectar Firebase)");
    }

    // Backup en txt
    downloadTxt("Ticket_" + folio + ".txt", data.ticket_texto);

    setTimeout(() => {
      cart = [];
      window.location.reload();
    }, 1500);

  } catch (error) {
    console.error(error);
    document.getElementById('btn-submit').disabled = false;
    document.getElementById('btn-submit').innerText = "Enviar Orden Completa";
  }
}

function downloadTxt(filename, text) {
  const blob = new Blob([text], { type: 'text/plain' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
