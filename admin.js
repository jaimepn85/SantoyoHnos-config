import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, onSnapshot, query, doc, updateDoc, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Servidor local de imágenes (Node.js + Express + Multer)
const UPLOAD_SERVER = 'https://santoyohnos-server.up.railway.app';

const firebaseConfig = {
  apiKey: "AIzaSyAOeWF2YrkCZ5qs7jrsegIuwMWOij8hHME",
  authDomain: "santoyohnos-37f3b.firebaseapp.com",
  projectId: "santoyohnos-37f3b",
  storageBucket: "santoyohnos-37f3b.firebasestorage.app",
  messagingSenderId: "1002549456128",
  appId: "1:1002549456128:web:c32ce6df7c1101af4e97e5",
  measurementId: "G-V1F3NV1C73"
};

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// State
let allOrders = [];
let currentSelectedOrder = null;
let selectedOrderIds = new Set();
let currentlyVisibleIds = [];

document.addEventListener('DOMContentLoaded', () => {
  initRealtime();
  
  // Filter listeners
  ['admin-search', 'filter-state', 'filter-date'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
      renderOrdersList();
      updateCheckAllState();
    });
  });

  // Global actions
  document.getElementById('check-all-filtered').addEventListener('change', (e) => {
    const checked = e.target.checked;
    if (checked) {
      currentlyVisibleIds.forEach(id => selectedOrderIds.add(id));
    } else {
      currentlyVisibleIds.forEach(id => selectedOrderIds.delete(id));
    }
    renderOrdersList(); // Updates local checkboxes visually
  });

  document.getElementById('btn-consolidar').addEventListener('click', showConsolidationModal);
  document.getElementById('btn-close-modal').addEventListener('click', () => {
    document.getElementById('consolidation-modal').classList.add('hidden');
  });

  // Status Change
  document.getElementById('det-status-select').addEventListener('change', (e) => {
    if (!currentSelectedOrder) return;
    const newStatus = e.target.value;
    const docRef = doc(db, "pedidos", currentSelectedOrder.id);
    updateDoc(docRef, { estado: newStatus }).then(() => {
      console.log("Estado actualizado");
    }).catch(err => alert("Error al actualizar estado"));
  });

  // Export buttons
  document.getElementById('btn-copy-names').addEventListener('click', () => {
    const textarea = document.getElementById('det-nombres');
    if (!textarea.value) return;
    textarea.select();
    document.execCommand('copy');
    alert("¡Nombres copiados al portapapeles!");
  });

  document.getElementById('btn-dl-names').addEventListener('click', () => {
    if (!currentSelectedOrder) return;
    const textarea = document.getElementById('det-nombres');
    if (!textarea.value) {
      alert("No hay nombres para descargar en este pedido.");
      return;
    }
    const filename = `Nombres_${currentSelectedOrder.folio}.txt`;
    downloadTxt(filename, textarea.value);
  });

  initMateriales();
});

function initRealtime() {
  const q = query(collection(db, "pedidos")); // Fetch all
  
  onSnapshot(q, (snapshot) => {
    const array = [];
    snapshot.forEach((doc) => {
      array.push({ id: doc.id, ...doc.data() });
    });
    
    // Sort descending by date locally to avoid forcing Firestore indexes
    array.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    
    allOrders = array;
    renderOrdersList();
  }, (error) => {
    console.error("Firebase fetch error: ", error);
    document.getElementById('orders-list').innerHTML = `<p style="color:red; text-align:center;">Error conectando a Firebase. Verifica tus credenciales o conexión a internet.</p>`;
  });
}

function renderOrdersList() {
  const container = document.getElementById('orders-list');
  const term = document.getElementById('admin-search').value.toLowerCase().trim();
  const stateFilter = document.getElementById('filter-state').value;
  const dateFilter = document.getElementById('filter-date').value;
  
  container.innerHTML = '';
  currentlyVisibleIds = [];

  const now = new Date();
  
  const filtered = allOrders.filter(order => {
    // text
    const c = (order.cliente || "").toLowerCase();
    const f = (order.folio || "").toLowerCase();
    const matchText = c.includes(term) || f.includes(term);

    // state (fallbacks to 'pendiente' if it has no status)
    const oState = order.estado || "pendiente";
    const matchState = stateFilter === 'todos' ? true : oState === stateFilter;

    // date
    const d = new Date(order.fecha);
    let matchDate = true;
    if (dateFilter === 'hoy') {
      matchDate = d.toDateString() === now.toDateString();
    } else if (dateFilter === 'semana') {
      const diffTime = Math.abs(now - d);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
      matchDate = diffDays <= 7;
    } else if (dateFilter === 'mes') {
      matchDate = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }

    return matchText && matchState && matchDate;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:#9ca3af; margin-top:2rem;">No se encontraron pedidos</p>`;
    return;
  }

  filtered.forEach(order => {
    currentlyVisibleIds.push(order.id);
    
    const card = document.createElement('div');
    card.className = 'order-card';
    if (currentSelectedOrder && currentSelectedOrder.id === order.id) {
      card.classList.add('selected');
    }

    const unformattedDate = new Date(order.fecha);
    const timeStr = unformattedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = unformattedDate.toLocaleDateString();

    const isChecked = selectedOrderIds.has(order.id) ? 'checked' : '';

    card.innerHTML = `
      <input type="checkbox" class="card-checkbox" data-id="${order.id}" ${isChecked}>
      <div class="card-body">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <span style="font-size:0.8rem; color:#6b7280; font-weight:600;">${order.folio}</span>
          <span style="font-size:0.8rem; color:#9ca3af;">${timeStr} - ${dateStr}</span>
        </div>
        <div style="font-weight:600; color:var(--text-main); text-transform:uppercase; font-size:0.95rem;">
          ${order.cliente}
        </div>
        <div style="margin-top:0.5rem; font-size:0.85rem; color:var(--text-muted);">
          ${order.totalModelos} Modelos • ${order.totalPiezas} Pzas
        </div>
      </div>
    `;

    // Evitar que el clic en el checkbox dispare la selección de la tarjeta principal
    const chk = card.querySelector('.card-checkbox');
    chk.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.checked) selectedOrderIds.add(order.id);
      else selectedOrderIds.delete(order.id);
      updateCheckAllState();
    });

    card.addEventListener('click', () => {
      selectOrder(order);
    });

    container.appendChild(card);
  });
  updateCheckAllState();
}

function updateCheckAllState() {
  const checkAll = document.getElementById('check-all-filtered');
  if (currentlyVisibleIds.length === 0) {
    checkAll.checked = false;
    return;
  }
  const allSelected = currentlyVisibleIds.every(id => selectedOrderIds.has(id));
  checkAll.checked = allSelected;
}

function selectOrder(order) {
  currentSelectedOrder = order;
  renderOrdersList(); // to update visual 'selected' class
  
  document.getElementById('empty-state').classList.add('hidden');
  document.getElementById('order-details-container').classList.remove('hidden');

  // Fill tags
  document.getElementById('det-cliente').textContent = order.cliente;
  document.getElementById('det-folio').textContent = order.folio;
  
  const dObj = new Date(order.fecha);
  document.getElementById('det-fecha').textContent = `Recibido: ${dObj.toLocaleDateString()} a las ${dObj.toLocaleTimeString()}`;
  document.getElementById('det-piezas').textContent = `${order.totalPiezas} piezas en ${order.totalModelos} modelo(s)`;
  document.getElementById('det-status-select').value = order.estado || "pendiente";

  // Fill Produccion
  document.getElementById('det-produccion').textContent = order.produccion || "Formato de producción vacío.";

  // Aggregate Nombres from Modelos array
  let masterNamesText = "";
  
  if (order.modelos && order.modelos.length > 0) {
    order.modelos.forEach(m => {
      if (m.nombres && m.nombres.length > 0) {
        // En tu envío, si el usuario usó 'copiar lista' o 'archivo', generamos un string gigante o un array.
        // Pero en tu función nueva 'app.js' pusiste: [item.names.count + " nombres adjuntos"]
        // Wait, the client generates a literal string if it was 'copy'. But if it was 'file', the content wasn't read.
        // If it was 'one', it's an array with 1 name.
        m.nombres.forEach(nr => {
           masterNamesText += nr + "\n";
        });
      }
    });
  }

  const domNames = document.getElementById('det-nombres');
  domNames.value = masterNamesText.trim();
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

// ----------------------------------------------------
// CONSOLIDACION MASTER LOGGER
// ----------------------------------------------------

let cacheConsolidadoLote = null;

function showConsolidationModal() {
  if (selectedOrderIds.size === 0) {
    alert("No has seleccionado ningún pedido de la lista para consolidar.");
    return;
  }
  
  const modal = document.getElementById('consolidation-modal');
  modal.classList.remove('hidden');
  
  const pedidos = allOrders.filter(o => selectedOrderIds.has(o.id));
  const res = consolidarLote(pedidos);
  cacheConsolidadoLote = res;
  
  document.getElementById('modal-corte').textContent = res.textoCorte;
  document.getElementById('modal-produccion').textContent = res.textoProduccion;
  document.getElementById('modal-subtitle').textContent = `Se consolidaron ${pedidos.length} pedidos.`;
  
  const cacheConsolidadoTexto = "=============== ORDEN DE CORTE ===============\n\n" + res.textoCorte + "\n\n=============== ORDEN DE PRODUCCIÓN ===============\n\n" + res.textoProduccion;

  const btnDl = document.getElementById('btn-download-consolidation');
  const clone1 = btnDl.cloneNode(true);
  btnDl.parentNode.replaceChild(clone1, btnDl);
  clone1.addEventListener('click', () => {
    downloadTxt(`Consolidado_${new Date().getTime()}.txt`, cacheConsolidadoTexto);
  });

  const btnPdf = document.getElementById('btn-pdf-corte');
  const clone2 = btnPdf.cloneNode(true);
  btnPdf.parentNode.replaceChild(clone2, btnPdf);
  clone2.addEventListener('click', () => {
    const loteId = "LT-" + new Date().getTime().toString().substr(-6);
    generarPDFCorte(cacheConsolidadoLote, loteId, pedidos);
  });

  const btnPdfP = document.getElementById('btn-pdf-produccion');
  const clone3 = btnPdfP.cloneNode(true);
  btnPdfP.parentNode.replaceChild(clone3, btnPdfP);
  clone3.addEventListener('click', () => {
    const loteId = "LT-" + new Date().getTime().toString().substr(-6);
    generarPDFProduccion(cacheConsolidadoLote, loteId, pedidos);
  });
}

// Normaliza colores: acepta strings (pedidos viejos) u objetos {id, nombre} (nuevos)
function getNombreColor(c) {
  return typeof c === 'object' && c !== null ? (c.nombre || '') : (c || '');
}

function consolidarLote(pedidos) {
  let modelosAgrupadosObj = {};
  let dictEsq = {};

  pedidos.forEach(pedido => {
    (pedido.modelos || []).forEach(m => {
       const m_diseno = m.diseno || "Lisa";
       const m_tamano = m.tamano || "Carta";
       const coloresNorm = (m.colores || []).map(getNombreColor);

       let logoTipoStr = typeof m.logo === 'object' ? m.logo.tipo : m.logo;
       let logoColorStr = typeof m.logo === 'object' ? m.logo.color : 'none';
       
       const baseKey = `${m_diseno.toUpperCase()} - ${m_tamano.toUpperCase()} | Logo: ${logoTipoStr} (${logoColorStr}) | Esq: ${m.esquineros}`;
       const exactKey = `${baseKey} | Colores: ${coloresNorm.join('-')}`;

       if(!modelosAgrupadosObj[exactKey]) {
          modelosAgrupadosObj[exactKey] = { 
            baseKey, count: 0, colores: coloresNorm, 
            diseno: m_diseno, tamano: m_tamano, 
            logoTipo: logoTipoStr, logoColor: logoColorStr,
            esquineros: m.esquineros, namesCount: 0 
          };
       }
       modelosAgrupadosObj[exactKey].count += m.cantidad;
       if(m.nombres && m.nombres.length) {
          modelosAgrupadosObj[exactKey].namesCount += m.nombres.length;
       }

       // Parse corners mathematically
       if (m.esquineros && m.esquineros !== 'Sin esquineros') {
         const parts = m.esquineros.split(' ');
         if(parts.length >= 2) {
           const c = parseInt(parts[0]) || 0;
           const col = parts.slice(1).join(' ').toUpperCase();
           if(!dictEsq[col]) dictEsq[col] = 0;
           dictEsq[col] += (c * m.cantidad);
         }
       }
    });
  });

  // Calculate ordenProduccion
  let txtProduccion = "";
  let baseKeyGroups = {};
  let ordenProduccionArreglo = [];

  for(let exKey in modelosAgrupadosObj) {
     const data = modelosAgrupadosObj[exKey];
     let agrupador = `${data.diseno.toUpperCase()} - ${data.tamano.toUpperCase()}`;
     if(!baseKeyGroups[agrupador]) baseKeyGroups[agrupador] = { total:0, variants: [] };
     baseKeyGroups[agrupador].total += data.count;
     baseKeyGroups[agrupador].variants.push(data);
  }

  for(let bk in baseKeyGroups) {
     txtProduccion += `MODELO: ${bk}\n`;
     txtProduccion += `TOTAL: ${baseKeyGroups[bk].total} piezas\n\nVARIANTES:\n`;
     // Construct the output object directly too
     let prodGroup = {
       modelo: bk,
       total: baseKeyGroups[bk].total,
       variants: []
     };
     
     baseKeyGroups[bk].variants.forEach(v => {
         txtProduccion += `  -> ${v.count} piezas [${v.colores.map(getNombreColor).join(' + ')}]`;
        if(v.namesCount > 0) txtProduccion += ` (+ ${v.namesCount} grabados personales)`;
        txtProduccion += `\n`;
        prodGroup.variants.push(v);
     });
     txtProduccion += `\n------------------------------------\n\n`;

     ordenProduccionArreglo.push(prodGroup);
  }

  // Calculate ordenCorte
  let txtCorte = "";
  let ordenCorteArreglo = [];

  for(let bk in baseKeyGroups) {
     let corteGroup = {
       modelo: bk,
       total: baseKeyGroups[bk].total,
       slots: []
     };

     txtCorte += `DISEÑO: ${bk}\n`;
     txtCorte += `TOTAL: ${baseKeyGroups[bk].total} piezas\n\nCORTAR:\n`;
     
     let variants = baseKeyGroups[bk].variants;
     let firstVariant = variants[0];
     let slotsCount = typeof window.DESIGNS_CONFIG !== 'undefined' && window.DESIGNS_CONFIG[firstVariant.diseno] ? window.DESIGNS_CONFIG[firstVariant.diseno].slots.length : firstVariant.colores.length;
     
     let accSlots = {};
     for(let i=0; i<slotsCount; i++) accSlots[i] = {};

      variants.forEach(v => {
         v.colores.map(getNombreColor).forEach((cString, i) => {
            if(accSlots[i]) {
              if(!accSlots[i][cString]) accSlots[i][cString] = 0;
              accSlots[i][cString] += v.count;
            }
         });
     });

     for(let i=0; i<slotsCount; i++) {
        const slotName = typeof window.DESIGNS_CONFIG !== 'undefined' && window.DESIGNS_CONFIG[firstVariant.diseno] ? window.DESIGNS_CONFIG[firstVariant.diseno].slots[i].name : `Sección ${i+1}`;
        
        let slotArr = [];
        for(let color in accSlots[i]) {
            slotArr.push({ color: color, qty: accSlots[i][color] });
        }
        // Requirement #7: order materials from highest to lowest
        slotArr.sort((a,b) => b.qty - a.qty);

        corteGroup.slots.push({ name: slotName.toUpperCase(), list: slotArr });

        if(slotsCount > 1) {
           txtCorte += `  [${slotName.toUpperCase()}]\n`;
        }
        slotArr.forEach(item => {
            txtCorte += `  - ${item.color}: ${item.qty} piezas\n`;
        });
        txtCorte += `\n`;
     }
     txtCorte += `------------------------------------\n\n`;
     
     ordenCorteArreglo.push(corteGroup);
  }

  if (txtProduccion === "") txtProduccion = "No hay datos.";
  if (txtCorte === "") txtCorte = "No hay datos.";

  // ---- POR CLIENTE: estructura separada por pedido ----
  const porCliente = pedidos.map(pedido => {
    let clienteModelosObj = {};

    (pedido.modelos || []).forEach(m => {
      const m_diseno = m.diseno || "Lisa";
      const m_tamano = m.tamano || "Carta";
      const agrupador = `${m_diseno.toUpperCase()} - ${m_tamano.toUpperCase()}`;

      if (!clienteModelosObj[agrupador]) {
        clienteModelosObj[agrupador] = { modelo: agrupador, diseno: m_diseno, total: 0, variants: [] };
      }
      clienteModelosObj[agrupador].total += m.cantidad;
      clienteModelosObj[agrupador].variants.push(m);
    });

    // Corte slots por cliente
    const corteGroups = Object.values(clienteModelosObj).map(group => {
      const firstV = group.variants[0];
      const slotsCount = typeof window.DESIGNS_CONFIG !== 'undefined' && window.DESIGNS_CONFIG[group.diseno]
        ? window.DESIGNS_CONFIG[group.diseno].slots.length
        : (firstV.colores || []).length;

      let accSlots = {};
      for (let i = 0; i < slotsCount; i++) accSlots[i] = {};
      group.variants.forEach(v => {
        (v.colores || []).forEach((c, i) => {
          if (accSlots[i]) {
            if (!accSlots[i][c]) accSlots[i][c] = 0;
            accSlots[i][c] += v.cantidad;
          }
        });
      });

      const slots = [];
      for (let i = 0; i < slotsCount; i++) {
        const slotName = typeof window.DESIGNS_CONFIG !== 'undefined' && window.DESIGNS_CONFIG[group.diseno]
          ? window.DESIGNS_CONFIG[group.diseno].slots[i].name
          : `Sección ${i + 1}`;
        const list = Object.entries(accSlots[i])
          .map(([color, qty]) => ({ color, qty }))
          .sort((a, b) => b.qty - a.qty);
        slots.push({ name: slotName.toUpperCase(), list });
      }
      return { modelo: group.modelo, total: group.total, slots };
    });

    // Produccion por cliente
    const produccionGroups = Object.values(clienteModelosObj).map(group => {
      let collapsedMap = {};
      group.variants.forEach(v => {
        const logoTipo = typeof v.logo === 'object' ? v.logo.tipo : v.logo;
        const logoColor = typeof v.logo === 'object' ? v.logo.color : 'none';
        const clave = `${(v.colores || []).join('+')} | ${logoTipo} (${logoColor}) | ${v.esquineros}`;
        if (!collapsedMap[clave]) {
          collapsedMap[clave] = { colores: v.colores || [], logoTipo, logoColor, esquineros: v.esquineros, count: 0, namesCount: 0 };
        }
        collapsedMap[clave].count += v.cantidad;
        if (v.nombres && v.nombres.length) collapsedMap[clave].namesCount += v.nombres.length;
      });
      return { modelo: group.modelo, total: group.total, variants: Object.values(collapsedMap) };
    });

    return {
      cliente: pedido.cliente || 'Sin nombre',
      folio: pedido.folio || '',
      corteGroups,
      produccionGroups
    };
  });

  const outputObject = {
    textoCorte: txtCorte,
    textoProduccion: txtProduccion,
    ordenCorteArreglo: ordenCorteArreglo,
    ordenProduccionArreglo: ordenProduccionArreglo,
    porCliente,
    esquineros: dictEsq,
    resumen: {
      pedidosAnalizados: pedidos.length,
      timestamp: new Date().toISOString()
    }
  };

  return outputObject;
}

function generarPDFCorte(estructuras, loteId, pedidos = []) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("Error: jsPDF no se cargó correctamente. Revisa la conexión a internet de la CDN.");
    return;
  }
  
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let cursorY = margin;
  
  function checkPageBreak(heightNeeded) {
    if (cursorY + heightNeeded > pageHeight - margin) {
      doc.addPage();
      cursorY = margin;
    }
  }

  // HEADER (INDUSTRIAL FORMAT)
  const clientesStr = pedidos.length > 0
    ? pedidos.map(p => (p.cliente || '').toUpperCase()).join(' | ')
    : '';

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(0, 0, 0);
  doc.text("SANTOYO HNOS.", margin, cursorY);
  cursorY += 8;
  
  doc.setFontSize(14);
  doc.setTextColor(80, 80, 80);
  doc.text("ORDEN DE CORTE DE PRODUCCIÓN", margin, cursorY);
  cursorY += 6;

  if (clientesStr) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    const splitClientes = doc.splitTextToSize(`CLIENTE(S): ${clientesStr}`, 170);
    doc.text(splitClientes, margin, cursorY);
    cursorY += splitClientes.length * 5 + 2;
  }
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  doc.text(`Fecha de emisión: ${new Date().toLocaleString()}`, margin, cursorY);
  cursorY += 5;
  doc.setFont("helvetica", "bold");
  doc.text(`LOTE DE CONSOLIDACIÓN: ${loteId}`, margin, cursorY);
  cursorY += 10;
  
  doc.setDrawColor(0);
  doc.setLineWidth(0.8);
  doc.line(margin, cursorY, 210 - margin, cursorY);
  cursorY += 10;

  // LOOP THROUGH CUT MODELS (agregado, todos los pedidos juntos)
  estructuras.ordenCorteArreglo.forEach(corteData => {
    checkPageBreak(35);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(20, 20, 20);
    const splitModelo = doc.splitTextToSize(`MODELO: ${corteData.modelo}`, 170);
    doc.text(splitModelo, margin, cursorY);
    cursorY += (splitModelo.length * 5) + 1;

    doc.text(`TOTAL: ${corteData.total} PIEZAS`, margin, cursorY);
    cursorY += 8;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(40, 40, 40);

    corteData.slots.forEach(slot => {
      slot.list.forEach(item => {
        checkPageBreak(8);
        doc.setFont("helvetica", "bold");
        doc.text(`${slot.name}:`, margin + 6, cursorY);
        doc.setFont("helvetica", "normal");
        doc.text(`${item.qty} piezas  —  Color: ${item.color}`, margin + 65, cursorY);
        cursorY += 6;
      });
    });

    cursorY += 6;
    doc.setDrawColor(220);
    doc.setLineWidth(0.3);
    doc.line(margin, cursorY, 210 - margin, cursorY);
    cursorY += 10;
  });

  doc.save(`OrdenCorte_${loteId}.pdf`);
}

function generarPDFProduccion(estructuras, loteId, pedidos = []) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("Error: jsPDF no se cargó correctamente. Revisa la conexión a internet de la CDN.");
    return;
  }
  
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let cursorY = margin;
  
  function checkPageBreak(heightNeeded) {
    if (cursorY + heightNeeded > pageHeight - margin) {
      doc.addPage();
      cursorY = margin;
    }
  }

  // HEADER (INDUSTRIAL FORMAT)
  const clientesStr = pedidos.length > 0
    ? pedidos.map(p => (p.cliente || '').toUpperCase()).join(' | ')
    : '';

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(0, 0, 0);
  doc.text("SANTOYO HNOS.", margin, cursorY);
  cursorY += 8;
  
  doc.setFontSize(14);
  doc.setTextColor(80, 80, 80);
  doc.text("ORDEN DE PRODUCCIÓN", margin, cursorY);
  cursorY += 6;

  if (clientesStr) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    const splitClientes = doc.splitTextToSize(`CLIENTE(S): ${clientesStr}`, 170);
    doc.text(splitClientes, margin, cursorY);
    cursorY += splitClientes.length * 5 + 2;
  }
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  doc.text(`Fecha de emisión: ${new Date().toLocaleString()}`, margin, cursorY);
  cursorY += 5;
  doc.setFont("helvetica", "bold");
  doc.text(`LOTE DE ENSAMBLAJE: ${loteId}`, margin, cursorY);
  cursorY += 10;
  
  doc.setDrawColor(0);
  doc.setLineWidth(0.8);
  doc.line(margin, cursorY, 210 - margin, cursorY);
  cursorY += 14;

  // LOOP THROUGH CLIENTS → MODELS
  estructuras.porCliente.forEach(clienteData => {
    checkPageBreak(22);

    // -- Encabezado de cliente --
    doc.setFillColor(230, 230, 230);
    doc.rect(margin, cursorY - 5, 170, 10, 'F');
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.text(`CLIENTE: ${clienteData.cliente.toUpperCase()}   |   FOLIO: ${clienteData.folio}`, margin + 2, cursorY);
    cursorY += 12;

    clienteData.produccionGroups.forEach(prodData => {
      checkPageBreak(35);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(20, 20, 20);
      const splitModelo = doc.splitTextToSize(`MODELO: ${prodData.modelo}`, 165);
      doc.text(splitModelo, margin + 4, cursorY);
      cursorY += (splitModelo.length * 5) + 1;

      doc.text(`TOTAL: ${prodData.total} PIEZAS`, margin + 4, cursorY);
      cursorY += 8;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      doc.text("VARIANTES EXACTAS:", margin + 4, cursorY);
      cursorY += 7;

      prodData.variants.forEach(variant => {
        checkPageBreak(32);
        let lineMarginX = margin + 8;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        doc.text(`- ${variant.count} piezas`, lineMarginX, cursorY);
        cursorY += 6;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(40, 40, 40);

        doc.text(`Colores: ${variant.colores.join(' + ')}`, lineMarginX + 4, cursorY);
        cursorY += 5;

        const logoTxt = variant.logoTipo === 'none' ? 'Ninguno' : `${variant.logoTipo} (${variant.logoColor})`;
        doc.text(`Logo: ${logoTxt}`, lineMarginX + 4, cursorY);
        cursorY += 5;

        const esqTxt = variant.esquineros === 'Sin esquineros' ? 'Ninguno' : variant.esquineros;
        doc.text(`Esquineros: ${esqTxt}`, lineMarginX + 4, cursorY);
        cursorY += 5;

        doc.setFont("helvetica", "bold");
        doc.text(`Nombres personalizables: ${variant.namesCount}`, lineMarginX + 4, cursorY);
        doc.setFont("helvetica", "normal");
        cursorY += 10;
      });

      cursorY += 2;
      doc.setDrawColor(200);
      doc.setLineWidth(0.2);
      doc.line(margin + 4, cursorY, 210 - margin, cursorY);
      cursorY += 8;
    });

    doc.setDrawColor(100);
    doc.setLineWidth(0.5);
    doc.line(margin, cursorY, 210 - margin, cursorY);
    cursorY += 12;
  });


  doc.save(`OrdenProduccion_${loteId}.pdf`);
}

// ============================================================
// MÓDULO DE MATERIALES (Colores de Vinipiel)
// ============================================================

let adminMaterialesCache = [];

function switchTab(tabName) {
  ['pedidos', 'materiales'].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tabName);
    document.getElementById(`tab-btn-${t}`).classList.toggle('active', t === tabName);
  });
}

function initMateriales() {
  onSnapshot(collection(db, "materiales"), (snapshot) => {
    const lista = [];
    snapshot.forEach(d => lista.push({ id: d.id, ...d.data() }));
    adminMaterialesCache = lista.filter(m => m.activo !== false);

    // Exponer globalmente para el configurador (index.html / app.js)
    window.materialesCache = adminMaterialesCache;
    if (typeof window.onMaterialesLoaded === 'function') window.onMaterialesLoaded();

    aplicarFiltroMateriales();
  });

  // Formulario
  document.getElementById('mat-submit-btn').addEventListener('click', guardarMaterial);
  document.getElementById('mat-cancel-btn').addEventListener('click', cancelarEdicion);

  document.getElementById('mat-imagen').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const preview = document.getElementById('mat-img-preview');
    if (file) { preview.src = URL.createObjectURL(file); preview.style.display = 'block'; }
    else       { preview.style.display = 'none'; }
  });

  document.getElementById('mat-hex').addEventListener('input', (e) => {
    const hex = e.target.value.trim();
    if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
      document.getElementById('mat-hex-preview').style.background = hex;
    }
  });

  document.getElementById('mat-search').addEventListener('input', aplicarFiltroMateriales);
  document.getElementById('mat-filter-tipo').addEventListener('change', aplicarFiltroMateriales);
}

function aplicarFiltroMateriales() {
  const term    = (document.getElementById('mat-search')?.value || '').toLowerCase();
  const tipoFil = (document.getElementById('mat-filter-tipo')?.value || '');
  const filtered = adminMaterialesCache.filter(m => {
    const matchTerm = !term || (m.nombre || '').toLowerCase().includes(term);
    const matchTipo = !tipoFil || (m.tipo || []).includes(tipoFil);
    return matchTerm && matchTipo;
  });
  renderMateriales(filtered);
}

function renderMateriales(lista) {
  const grid = document.getElementById('mat-grid');
  if (!grid) return;
  if (!lista || lista.length === 0) {
    grid.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1; padding:2rem 0;">No hay materiales activos.</p>`;
    return;
  }
  grid.innerHTML = lista.map(m => {
    const tiposStr = (m.tipo || []).join(', ');
    const hexDot   = m.hex ? `<span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${m.hex};margin-right:5px;border:1px solid #ccc;vertical-align:middle;"></span>` : '';
    const imgHtml  = m.imagenUrl
      ? `<img class="mat-card-img" src="${m.imagenUrl}" alt="${m.nombre}" loading="lazy">`
      : `<div class="mat-card-img no-img">🎨</div>`;
    return `
      <div class="mat-card">
        ${imgHtml}
        <div class="mat-card-body">
          <div class="mat-card-name">${hexDot}${m.nombre}</div>
          <div class="mat-card-tipo">${tiposStr || '—'}</div>
          <div class="mat-card-actions">
            <button class="btn-edit" onclick="editarMaterial('${m.id}')">✏️ Editar</button>
            <button class="btn-del"  onclick="eliminarMaterial('${m.id}','${m.nombre.replace(/'/g,"\\'")}')" >🗑️</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

async function guardarMaterial() {
  const nombre = document.getElementById('mat-nombre').value.trim();
  const tipos  = [...document.querySelectorAll('input[name="mat-tipo"]:checked')].map(cb => cb.value);
  const hex    = document.getElementById('mat-hex').value.trim() || null;
  const imagen = document.getElementById('mat-imagen').files[0];
  const editId = document.getElementById('mat-edit-id').value;

  if (!nombre)            { alert('El nombre es obligatorio.'); return; }
  if (tipos.length === 0) { alert('Selecciona al menos un tipo de uso.'); return; }
  if (!editId && !imagen) { alert('La imagen es obligatoria para materiales nuevos.'); return; }

  const btn = document.getElementById('mat-submit-btn');
  btn.disabled = true; btn.textContent = '⏳ Guardando...';

  try {
    let imagenUrl = null;

    if (imagen) {
      // 1. Subir imagen al servidor local (Node.js + Express + Multer)
      const formData = new FormData();
      formData.append('imagen', imagen);

      const res = await fetch(`${UPLOAD_SERVER}/upload`, {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || 'Error al subir imagen al servidor');
      }

      const data = await res.json();
      imagenUrl = data.url; // http://localhost:3000/materiales/filename.jpg
    }

    // 2. Guardar en Firestore (solo metadatos + URL)
    const docData = { nombre, tipo: tipos, activo: true };
    if (hex)       docData.hex = hex;
    if (imagenUrl) docData.imagenUrl = imagenUrl;

    if (editId) {
      await updateDoc(doc(db, 'materiales', editId), docData);
      alert('✅ Material actualizado.');
    } else {
      docData.fecha = serverTimestamp();
      await addDoc(collection(db, 'materiales'), docData);
      alert('✅ Material guardado.');
    }

    cancelarEdicion();
  } catch (err) {
    console.error('[guardarMaterial]', err);
    if (err.message.includes('fetch') || err.message.includes('NetworkError') || err.message.includes('Failed to fetch')) {
      alert('❌ No se pudo conectar al servidor local.\n\nAsegúrate de que el servidor esté corriendo:\n  node server.js\n(en la carpeta del proyecto)');
    } else {
      alert('Error al guardar material: ' + err.message);
    }
  } finally {
    btn.disabled = false; btn.textContent = '💾 Guardar Material';
  }
}

function editarMaterial(id) {
  const mat = adminMaterialesCache.find(m => m.id === id);
  if (!mat) return;

  document.getElementById('mat-edit-id').value = id;
  document.getElementById('mat-form-title').textContent = 'Editar Material';
  document.getElementById('mat-nombre').value = mat.nombre || '';
  document.getElementById('mat-hex').value    = mat.hex || '';
  if (mat.hex) document.getElementById('mat-hex-preview').style.background = mat.hex;

  document.querySelectorAll('input[name="mat-tipo"]').forEach(cb => {
    cb.checked = (mat.tipo || []).includes(cb.value);
  });

  if (mat.imagenUrl) {
    const prev = document.getElementById('mat-img-preview');
    prev.src = mat.imagenUrl; prev.style.display = 'block';
  }
  document.getElementById('mat-cancel-btn').style.display = '';
  switchTab('materiales');
  document.getElementById('mat-form').scrollIntoView({ behavior: 'smooth' });
}

function cancelarEdicion() {
  document.getElementById('mat-edit-id').value = '';
  document.getElementById('mat-form-title').textContent = 'Nuevo Material';
  document.getElementById('mat-nombre').value = '';
  document.getElementById('mat-hex').value    = '';
  document.getElementById('mat-hex-preview').style.background = '#f3f4f6';
  document.getElementById('mat-imagen').value = '';
  document.getElementById('mat-img-preview').style.display = 'none';
  document.getElementById('mat-img-preview').src = '';
  document.getElementById('mat-cancel-btn').style.display = 'none';
  document.querySelectorAll('input[name="mat-tipo"]').forEach(cb => cb.checked = false);
}

async function eliminarMaterial(id, nombre) {
  if (!confirm(`¿Marcar "${nombre}" como inactivo?\n\nEl material no se eliminará físicamente para preservar los pedidos existentes.`)) return;
  try {
    await updateDoc(doc(db, "materiales", id), { activo: false });
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

// Exponer funciones al scope global (necesario porque admin.js es un módulo)
window.switchTab       = switchTab;
window.editarMaterial  = editarMaterial;
window.eliminarMaterial = eliminarMaterial;

