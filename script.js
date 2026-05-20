// ==========================================
// CONFIGURACIÓN DE FIREBASE
// ==========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, where, updateDoc, doc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAvWajmDA9J0Zl0aZjeNNuFdgPTpN6nlNw",
    authDomain: "jav-parking-system.firebaseapp.com",
    projectId: "jav-parking-system",
    storageBucket: "jav-parking-system.firebasestorage.app",
    messagingSenderId: "367630253587",
    appId: "1:367630253587:web:233ab5d09c2b1ba26b09e6"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// 📄 FUNCIÓN AUXILIAR PARA FORMATEAR EN AM / PM
function formatearHora12(horas, minutos) {
    const ampm = horas >= 12 ? 'PM' : 'AM';
    let horas12 = horas % 12;
    horas12 = horas12 ? horas12 : 12; // El 0 debe ser 12
    const minutosStr = minutos.toString().padStart(2, '0');
    return `${horas12}:${minutosStr} ${ampm}`;
}

// 📄 FUNCIÓN AUXILIAR PARA FORMATEAR FECHAS A DD-MM-YYYY
function formatearFecha(dateObj) {
    if (!dateObj || isNaN(dateObj.getTime())) return "---";
    let dia = dateObj.getDate().toString().padStart(2, '0');
    let mes = (dateObj.getMonth() + 1).toString().padStart(2, '0');
    let anio = dateObj.getFullYear();
    return `${dia}-${mes}-${anio}`;
}

// 📄 FUNCIÓN AUXILIAR PARA PASAR TEXTO AM/PM O MILITAR A MINUTOS TOTALES
function horaAMinutos(horaStr) {
    let limpia = horaStr.trim().toUpperCase();
    let horas = 0;
    let minutos = 0;

    if (limpia.includes("AM") || limpia.includes("PM")) {
        const esPM = limpia.includes("PM");
        limpia = limpia.replace("AM", "").replace("PM", "").trim();
        const partes = limpia.split(":");
        horas = parseInt(partes[0], 10);
        minutos = parseInt(partes[1], 10);

        if (esPM && horas < 12) horas += 12;
        if (!esPM && horas === 12) horas = 0;
    } else {
        const partes = limpia.split(":");
        if (partes.length >= 2) {
            horas = parseInt(partes[0], 10);
            minutos = parseInt(partes[1], 10);
        }
    }
    return (horas * 60) + minutos;
}

// ==========================================
// CARGA INICIAL
// ==========================================
document.addEventListener("DOMContentLoaded", function() {
    let inputHora = document.getElementById("horaEntrada");
    let inputTipo = document.getElementById("tipoVehiculo");
    let inputPlaca = document.getElementById("placa");

    if (inputHora && inputTipo) {
        let ahora = new Date();
        const hh = ahora.getHours().toString().padStart(2, "0");
        const mm = ahora.getMinutes().toString().padStart(2, "0");
        inputHora.value = `${hh}:${mm}`;
        const tipoGuardado = localStorage.getItem("tipoVehiculoTemporal");
        if (tipoGuardado) inputTipo.value = tipoGuardado;
    }

    if (inputPlaca) {
        let placaGuardada = localStorage.getItem("placaTemporal");
        if (placaGuardada) inputPlaca.value = placaGuardada;
    }

    if (document.getElementById("contenedorMapa")) actualizarMapaDesdeFirebase();
    if (document.getElementById("tablaVehiculos")) actualizarTablaDesdeFirebase();
    if (document.getElementById("tablaReportes")) generarReportesDesdeFirebase();
});

// ==========================================
// SELECCIONAR TIPO EN EL INDEX
// ==========================================
function seleccionarTipo(tipo) {
    localStorage.setItem("tipoVehiculoTemporal", tipo);
    window.location.href = "registro.html";
}

// ==========================================
// INICIO Y OPCIONES DE REGISTRO
// ==========================================
async function registroAutomatico() {
    const placa = document.getElementById("placa").value.trim().toUpperCase();
    if (!placa) return alert("Por favor, ingrese la placa primero.");
    
    const espacio = await buscarEspacioDisponible();
    if (!espacio) return alert("Lo sentimos, el parqueadero está lleno.");

    localStorage.setItem("espacioSeleccionado", espacio);
    await procesarRegistro(placa); 
}

function prepararRegistroManual() {
    const placa = document.getElementById("placa").value.trim().toUpperCase();
    const tipo = document.getElementById("tipoVehiculo").value;
    const hora = document.getElementById("horaEntrada").value;

    if (!placa) return alert("Por favor, escriba la placa antes de ir al mapa.");
    
    localStorage.setItem("placaTemporal", placa);
    localStorage.setItem("tipoTemporal", tipo);
    localStorage.setItem("horaTemporal", hora);
    
    window.location.href = "parqueadero.html";
}

async function procesarRegistro(placaRecibida) {
    let hora = document.getElementById("horaEntrada") ? document.getElementById("horaEntrada").value : localStorage.getItem("horaTemporal");
    const tipo = document.getElementById("tipoVehiculo") ? document.getElementById("tipoVehiculo").value : localStorage.getItem("tipoTemporal");
    const placa = placaRecibida || localStorage.getItem("placaTemporal");
    let espacio = localStorage.getItem("espacioSeleccionado");

    if (!espacio) return alert("Error: No se ha seleccionado un espacio.");
    if (!placa) return alert("Error: No se encontró la placa.");

    if(hora && !hora.includes("AM") && !hora.includes("PM")) {
        const [h, m] = hora.split(":").map(Number);
        hora = formatearHora12(h, m);
    }

    try {
        await addDoc(collection(db, "vehiculos"), {
            placa: placa,
            tipo: tipo,
            horaEntrada: hora,
            espacio: espacio,
            estado: "activo",
            fecha: new Date()
        });

        localStorage.removeItem("espacioSeleccionado");
        localStorage.removeItem("placaTemporal");
        localStorage.removeItem("tipoTemporal");
        localStorage.removeItem("horaTemporal");
        
        const modal = document.createElement("div");
        modal.innerHTML = `
            <div style="position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;z-index:9999;animation:fadeIn 0.25s ease;">
                <div style="background:white;border-radius:24px;padding:40px 36px;max-width:360px;width:90%;text-align:center;box-shadow:0 20px 60px rgba(106,27,154,0.25);animation:slideUp 0.3s ease;">
                    <div style="background:linear-gradient(135deg,#6a1b9a,#ba68c8);color:white;border-radius:50px;padding:6px 20px;font-size:13px;font-weight:bold;display:inline-block;margin-bottom:16px;letter-spacing:1px;">¡REGISTRO EXITOSO!</div>
                    <h2 style="margin:0 0 6px;color:#6a1b9a;font-size:26px;">${placa}</h2>
                    <p style="color:#888;margin:0 0 20px;font-size:15px;text-transform:capitalize;">${tipo}</p>
                    <div style="background:#f3e5f5;border-radius:14px;padding:14px;margin-bottom:28px;display:flex;justify-content:center;align-items:center;gap:10px;">
                        <div style="text-align:left">
                            <div style="font-size:12px;color:#000000;font-weight:bold;">ESPACIO ASIGNADO</div>
                            <div style="font-size:28px;font-weight:bold;color:#6a1b9a;line-height:1.1;">${espacio}</div>
                        </div>
                    </div>
                    <button onclick="window.location.href='index.html'" style="background:linear-gradient(135deg,#6a1b9a,#ba68c8);color:white;border:none;border-radius:50px;padding:14px 40px;font-size:16px;font-weight:bold;cursor:pointer;width:100%;box-shadow:0 6px 20px rgba(106,27,154,0.35);">Aceptar ✓</button>
                </div>
            </div>
            <style>@keyframes fadeIn{from{opacity:0}to{opacity:1}}@keyframes slideUp{from{transform:translateY(30px);opacity:0}to{transform:translateY(0);opacity:1}}</style>
        `;
        document.body.appendChild(modal);

    } catch (e) {
        alert("Error de conexión con la base de datos.");
    }
}

async function buscarEspacioDisponible() {
    const lista = ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5", "C1", "C2", "C3", "C4", "C5"];
    try {
        const querySnapshot = await getDocs(collection(db, "vehiculos"));
        let ocupados = [];
        querySnapshot.forEach(doc => {
            if (doc.data().estado === "activo") ocupados.push(doc.data().espacio);
        });
        return lista.find(e => !ocupados.includes(e));
    } catch (e) { return null; }
}

// ==========================================
// MAPA Y TABLA (Para admin.html)
// ==========================================
async function actualizarMapaDesdeFirebase() {
    try {
        const querySnapshot = await getDocs(collection(db, "vehiculos"));
        document.querySelectorAll('.space').forEach(div => {
            div.classList.remove('ocupado');
            div.classList.add('libre');
        });

        querySnapshot.forEach((doc) => {
            const datos = doc.data();
            if (datos.estado === "activo" && datos.espacio) {
                const elEspacio = document.getElementById(`espacio-${datos.espacio}`);
                if (elEspacio) {
                    elEspacio.classList.remove('libre');
                    elEspacio.classList.add('ocupado');
                    elEspacio.style.pointerEvents = "none";
                }
            }
        });
    } catch (e) { console.log(e); }
}

async function actualizarTablaDesdeFirebase() {
    const tabla = document.getElementById("tablaVehiculos");
    if (!tabla) return;
    try {
        const querySnapshot = await getDocs(collection(db, "vehiculos"));
        while(tabla.rows.length > 1) tabla.deleteRow(1);

        querySnapshot.forEach((doc) => {
            const v = doc.data();
            if (v.estado === "activo") {
                let fila = tabla.insertRow();
                // 5 columnas: Placa, Tipo, Fecha, Hora Entrada, Espacio
                fila.insertCell(0).innerText = v.placa;
                fila.insertCell(1).innerText = v.tipo;
                
                let fechaTexto = "---";
                if (v.fecha) {
                    let fechaObj = v.fecha.toDate ? v.fecha.toDate() : new Date(v.fecha);
                    fechaTexto = formatearFecha(fechaObj);
                }
                fila.insertCell(2).innerText = fechaTexto;
                fila.insertCell(3).innerText = v.horaEntrada || "---";
                fila.insertCell(4).innerText = v.espacio || "---";
            }
        });
    } catch (e) { console.log(e); }
}

function seleccionar(event, espacio) {
    if (event.target.classList.contains("ocupado")) return;
    localStorage.setItem("espacioSeleccionado", espacio);
    
    document.querySelectorAll('.space').forEach(e => e.classList.remove('seleccionado'));
    event.target.classList.add('seleccionado');
    
    document.getElementById("espacioSeleccionado").innerHTML = `
        Espacio seleccionado: <b>${espacio}</b> <br>
        <button class="btnVehiculo" onclick="volverYRegistrar()">Confirmar y Registrar</button>
    `;
}

function volverYRegistrar() {
    const placa = localStorage.getItem("placaTemporal");
    if(placa) {
        procesarRegistro(placa);
    } else {
        alert("No hay datos de placa guardados.");
        window.location.href = "registro.html";
    }
}

// ==========================================
// SALIDA Y PAGO (salida.html)
// ==========================================
async function buscarVehiculoSalida() {
    const placaInput = document.getElementById('placaSalida').value.trim().toUpperCase();
    if (!placaInput) return alert('Por favor, ingrese una placa.');

    const q = query(collection(db, "vehiculos"), where("placa", "==", placaInput), where("estado", "==", "activo"));
    
    try {
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
            let vehiculo = null;
            let idFirebase = null;
            
            querySnapshot.forEach((doc) => {
                vehiculo = doc.data();
                idFirebase = doc.id;
            });

            const horaEntradaStr = vehiculo.horaEntrada; 
            const ahora = new Date();
            
            // 1. Formatear hora y fecha de salida actual
            const horaSalidaStr = formatearHora12(ahora.getHours(), ahora.getMinutes());
            const fechaSalidaStr = formatearFecha(ahora);

            // 2. Extraer y formatear fecha de ingreso real de Firebase
            let fechaEntradaObj = vehiculo.fecha && vehiculo.fecha.toDate ? vehiculo.fecha.toDate() : (vehiculo.fecha ? new Date(vehiculo.fecha) : ahora);
            const fechaEntradaStr = formatearFecha(fechaEntradaObj);

            // 3. Calcular minutos transcurridos (soportando múltiples días de estadía)
            let minutosTotalesEntrada = horaAMinutos(horaEntradaStr);
            let minutosTotalesSalida = horaAMinutos(horaSalidaStr);

            let diasDeDiferencia = 0;
            if (!isNaN(fechaEntradaObj.getTime())) {
                let fEntradaCero = new Date(fechaEntradaObj.getFullYear(), fechaEntradaObj.getMonth(), fechaEntradaObj.getDate());
                let fSalidaCero = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
                const diferenciaMilisegundos = fSalidaCero - fEntradaCero;
                diasDeDiferencia = Math.floor(diferenciaMilisegundos / (1000 * 60 * 60 * 24));
            }

            minutosTotalesSalida += (diasDeDiferencia * 24 * 60);

            let tiempoTranscurrido = minutosTotalesSalida - minutosTotalesEntrada;
            if (tiempoTranscurrido <= 0) tiempoTranscurrido = 1;

            // RN02: Cobro mínimo de 1 hora (60 minutos)
            const minutosParaCobro = Math.max(tiempoTranscurrido, 60);

            // Leer tarifas configuradas por el admin (o usar valores por defecto)
            const tarifaCarro = parseInt(localStorage.getItem("tarifaCarro")) || 4000;
            const tarifaMoto  = parseInt(localStorage.getItem("tarifaMoto"))  || 3000;
            const tarifaBici  = parseInt(localStorage.getItem("tarifaBici"))  || 2000;

            const tarifasPorHora = { carro: tarifaCarro, moto: tarifaMoto, bici: tarifaBici };
            const tarifaHora = tarifasPorHora[vehiculo.tipo] || tarifaCarro;
            const tarifaPorMinuto = tarifaHora / 60;

            const totalAPagar = Math.round(minutosParaCobro * tarifaPorMinuto);

            // 4. Pintar TODOS los campos en salida.html sin dejar ninguno en "---"
            if(document.getElementById('resPlaca')) document.getElementById('resPlaca').innerText = vehiculo.placa;
            if(document.getElementById('resTipo')) document.getElementById('resTipo').innerText = vehiculo.tipo || 'Vehículo';
            if(document.getElementById('resEspacio')) document.getElementById('resEspacio').innerText = vehiculo.espacio;
            if(document.getElementById('resFechaEntrada')) document.getElementById('resFechaEntrada').innerText = fechaEntradaStr; // ✨ NUEVA
            if(document.getElementById('resEntrada')) document.getElementById('resEntrada').innerText = horaEntradaStr;
            if(document.getElementById('resFechaSalida')) document.getElementById('resFechaSalida').innerText = fechaSalidaStr;   // ✨ NUEVA
            if(document.getElementById('resSalida')) document.getElementById('resSalida').innerText = horaSalidaStr;
            const textoTiempo = tiempoTranscurrido < 60
                ? tiempoTranscurrido + ' minutos (cobro mínimo: 1 hora)'
                : tiempoTranscurrido + ' minutos';
            if(document.getElementById('resTiempo')) document.getElementById('resTiempo').innerText = textoTiempo;
            if(document.getElementById('resTotal')) document.getElementById('resTotal').innerText = totalAPagar.toLocaleString();

            localStorage.setItem("idVehiculoSalida", idFirebase);
            localStorage.setItem("espacioALiberar", vehiculo.espacio);

            document.getElementById('reciboCobro').style.display = 'block';

        } else {
            alert('No se encontró ningún vehículo parqueado con la placa: ' + placaInput);
            document.getElementById('reciboCobro').style.display = 'none';
        }
    } catch (e) {
        console.error(e);
        alert("Hubo un error al conectar con la base de datos.");
    }
}

async function confirmarPago() {
    const idFirebase = localStorage.getItem("idVehiculoSalida");
    const espacio = localStorage.getItem("espacioALiberar");

    if (!idFirebase) return alert("Error procesando el pago.");

    const momentoActual = new Date();
    // Tomamos la hora directamente del recibo generado
    const horaSalidaGenerada = document.getElementById('resSalida') ? document.getElementById('resSalida').innerText : formatearHora12(momentoActual.getHours(), momentoActual.getMinutes());

    try {
        const vehiculoRef = doc(db, "vehiculos", idFirebase);
        const metodoPago = localStorage.getItem('metodoPagoSeleccionado') || 'efectivo';
        const metodoLabel = { efectivo: 'Efectivo 💵', tarjeta: 'Tarjeta 💳', qr: 'QR / Transferencia 📲' };
        await updateDoc(vehiculoRef, {
            estado: "finalizado",
            horaSalida: horaSalidaGenerada,
            fechaSalida: momentoActual,
            totalPagado: document.getElementById('resTotal').innerText,
            metodoPago: metodoPago
        });

        const placa = document.getElementById('resPlaca') ? document.getElementById('resPlaca').innerText : '';
        const total = document.getElementById('resTotal') ? document.getElementById('resTotal').innerText : '';
        const modal = document.createElement("div");
        modal.innerHTML = `
            <div style="position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;z-index:9999;animation:fadeIn 0.25s ease;">
                <div style="background:white;border-radius:24px;padding:40px 36px;max-width:360px;width:90%;text-align:center;box-shadow:0 20px 60px rgba(106,27,154,0.25);animation:slideUp 0.3s ease;">
                    <div style="background:linear-gradient(135deg,#2e7d32,#66bb6a);color:white;border-radius:50px;padding:6px 20px;font-size:13px;font-weight:bold;display:inline-block;margin-bottom:16px;letter-spacing:1px;">¡PAGO EXITOSO!</div>
                    <h2 style="margin:0 0 6px;color:#2e7d32;font-size:26px;">${placa}</h2>
                    <p style="color:#888;margin:0 0 10px;font-size:14px;">El vehículo puede salir del parqueadero</p>
                    <div style="display:inline-block;background:#f3e5f5;border-radius:50px;padding:5px 16px;font-size:13px;font-weight:bold;color:#6a1b9a;margin-bottom:16px;">${metodoLabel[metodoPago]}</div>
                    <div style="display:flex;gap:12px;justify-content:center;margin-bottom:20px;">
                        <div style="background:#f3e5f5;border-radius:14px;padding:14px 20px;flex:1;">
                            <div style="font-size:11px;color:#000;font-weight:bold;margin-bottom:4px;">ESPACIO LIBERADO</div>
                            <div style="font-size:24px;font-weight:bold;color:#6a1b9a;">${espacio}</div>
                        </div>
                        <div style="background:#e8f5e9;border-radius:14px;padding:14px 20px;flex:1;">
                            <div style="font-size:11px;color:#000;font-weight:bold;margin-bottom:4px;">TOTAL COBRADO</div>
                            <div style="font-size:24px;font-weight:bold;color:#2e7d32;">$${total}</div>
                        </div>
                    </div>
                    <button onclick="this.closest('div[style*=fixed]').parentElement.remove()" style="background:linear-gradient(135deg,#6a1b9a,#ba68c8);color:white;border:none;border-radius:50px;padding:14px 40px;font-size:16px;font-weight:bold;cursor:pointer;width:100%;box-shadow:0 6px 20px rgba(106,27,154,0.35);">Aceptar ✓</button>
                </div>
            </div>
            <style>@keyframes fadeIn{from{opacity:0}to{opacity:1}}@keyframes slideUp{from{transform:translateY(30px);opacity:0}to{transform:translateY(0);opacity:1}}</style>
        `;
        document.body.appendChild(modal);
        
        if(document.getElementById('placaSalida')) document.getElementById('placaSalida').value = '';
        if(document.getElementById('reciboCobro')) document.getElementById('reciboCobro').style.display = 'none';
        
        localStorage.removeItem("idVehiculoSalida");
        localStorage.removeItem("espacioALiberar");
        localStorage.removeItem("metodoPagoSeleccionado");

        if (document.getElementById("tablaReportes")) generarReportesDesdeFirebase();

    } catch (e) {
        console.error(e);
        alert("Hubo un error al liberar el espacio.");
    }
}

// ==========================================
// REPORTES (reportes.html - 8 Columnas)
// ==========================================
async function generarReportesDesdeFirebase(filtroDia = null, filtroMes = null) {
    const tabla = document.getElementById("tablaReportes");
    if (!tabla) return;

    try {
        const querySnapshot = await getDocs(collection(db, "vehiculos"));
        while(tabla.rows.length > 1) tabla.deleteRow(1);

        let totalRecaudado = 0;
        let totalVehiculos = 0;

        querySnapshot.forEach((doc) => {
            const v = doc.data();
            
            let fechaIngresoTexto = "---";
            let fechaExactaBD = "";
            let mesExactoBD = "";
            
            if (v.fecha) {
                let fechaObj = v.fecha.toDate ? v.fecha.toDate() : new Date(v.fecha);
                if (!isNaN(fechaObj.getTime())) {
                    let diaBD = fechaObj.getDate().toString().padStart(2, '0');
                    let mesBD = (fechaObj.getMonth() + 1).toString().padStart(2, '0');
                    let anioBD = fechaObj.getFullYear();
                    
                    fechaExactaBD = `${anioBD}-${mesBD}-${diaBD}`; 
                    mesExactoBD = `${anioBD}-${mesBD}`; 
                    fechaIngresoTexto = `${diaBD}-${mesBD}-${anioBD}`;
                }
            }

            if (filtroDia && fechaExactaBD !== filtroDia) return;
            if (filtroMes && mesExactoBD !== filtroMes) return;

            let fila = tabla.insertRow();
            let estadoStr = v.estado === "activo" ? "🟢 Activo" : "🔴 Salió";
            let pagoStr = v.totalPagado ? `$ ${v.totalPagado}` : "Pendiente";
            
            let fechaSalidaTexto = "---";
            let salidaStr = "---";

            if (v.estado === "activo") {
                fechaSalidaTexto = "Aún parqueado";
                salidaStr = "Aún parqueado";
            } else if (v.estado === "finalizado") {
                salidaStr = v.horaSalida || "---";
                
                if (v.fechaSalida) {
                    let fSalidaObj = v.fechaSalida.toDate ? v.fechaSalida.toDate() : new Date(v.fechaSalida);
                    if (!isNaN(fSalidaObj.getTime())) {
                        let diaS = fSalidaObj.getDate().toString().padStart(2, '0');
                        let mesS = (fSalidaObj.getMonth() + 1).toString().padStart(2, '0');
                        let anioS = fSalidaObj.getFullYear();
                        fechaSalidaTexto = `${diaS}-${mesS}-${anioS}`;
                    } else {
                        fechaSalidaTexto = fechaIngresoTexto;
                    }
                } else {
                    fechaSalidaTexto = fechaIngresoTexto; 
                }
            }

            if (v.estado === "finalizado" && v.totalPagado) {
                let valorNumerico = parseInt(v.totalPagado.toString().replace(/\./g, ''));
                if(!isNaN(valorNumerico)) totalRecaudado += valorNumerico;
            }
            totalVehiculos++;

            // Mapeo exacto de las 8 celdas de reportes.html
            fila.insertCell(0).innerText = v.placa;             
            fila.insertCell(1).innerText = v.tipo;              
            fila.insertCell(2).innerText = fechaIngresoTexto;   
            fila.insertCell(3).innerText = v.horaEntrada || "---";       
            fila.insertCell(4).innerText = fechaSalidaTexto;     
            fila.insertCell(5).innerText = salidaStr;           
            fila.insertCell(6).innerText = estadoStr;           
            fila.insertCell(7).innerText = pagoStr;             
        });

        let resumenDiv = document.getElementById("resumenReportes");
        if(resumenDiv) {
            let textoFiltro = "Historial Completo";
            if (filtroDia) {
                let [a, m, d] = filtroDia.split('-');
                textoFiltro = `Reporte del Día: ${d}-${m}-${a}`;
            }
            if (filtroMes) {
                let [a, m] = filtroMes.split('-');
                textoFiltro = `Reporte del Mes: ${m}-${a}`;
            }

            resumenDiv.innerHTML = `<span style="font-size: 14px; color: #888;">Mostrando: ${textoFiltro}</span><br>
                                    🚗 <b>Total de registros:</b> ${totalVehiculos} vehículos <br> 
                                    💵 <b>Total Recaudado:</b> $ ${totalRecaudado.toLocaleString()}`;
        }

    } catch (e) {
        console.error(e);
    }
}

function aplicarFiltros() {
    let dia = document.getElementById("filtroFecha").value; 
    let mes = document.getElementById("filtroMes").value; 
    generarReportesDesdeFirebase(dia || null, mes || null);
}

function limpiarFiltros() {
    document.getElementById("filtroFecha").value = "";
    document.getElementById("filtroMes").value = "";
    generarReportesDesdeFirebase(); 
}

// ==========================================
// HACER GLOBALES LAS FUNCIONES
// ==========================================
window.seleccionarTipo = seleccionarTipo;
window.registroAutomatico = registroAutomatico;
window.prepararRegistroManual = prepararRegistroManual;
window.procesarRegistro = procesarRegistro;
window.seleccionar = seleccionar;
window.volverYRegistrar = volverYRegistrar;
window.buscarVehiculoSalida = buscarVehiculoSalida;
window.confirmarPago = confirmarPago;
window.aplicarFiltros = aplicarFiltros; 
window.limpiarFiltros = limpiarFiltros;