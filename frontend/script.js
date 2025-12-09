const API_URL = 'http://localhost:3000/api/productos'; // Define la URL base para la API de productos
const productosContainer = document.getElementById('productos'); // Obtiene el contenedor para mostrar productos
const carritoContainer = document.getElementById('carrito'); // Obtiene el contenedor para mostrar el carrito
const totalContainer = document.getElementById('total'); // Obtiene el elemento para mostrar el total del carrito
const logoutBtn = document.getElementById('logoutBtn'); // Obtiene el botón de cerrar sesión
const bienvenida = document.getElementById('bienvenida'); // Obtiene el elemento para el mensaje de bienvenida

let carrito = []; // Inicializa un arreglo vacío para almacenar los productos del carrito

// Verifica si hay una sesión activa al cargar la página
async function verificarSesion() {
    try {
        const response = await fetch('http://localhost:3000/api/sesion', { // Envía solicitud GET para verificar sesión
            credentials: 'include' // Incluye cookies para autenticación
        });
        const data = await response.json(); // Convierte la respuesta a JSON
        if (!data.autenticado) { // Si no está autenticado
            window.location.href = '/login.html'; // Redirige a la página de login
        } else {
            if (bienvenida) { // Si existe el elemento de bienvenida
                bienvenida.textContent = `Bienvenido, ${data.usuario}`; // Muestra mensaje personalizado con el nombre de usuario
            }
            cargarProductos(); // Carga los productos si la sesión es válida
        }
    } catch (error) {
        console.error('Error al verificar sesión', error); // Registra error en consola
        window.location.href = '/login.html'; // Redirige a login en caso de error
    }
}

// Carga los productos desde la API
async function cargarProductos() {
    try {
        const response = await fetch(API_URL, { // Envía solicitud GET a la API de productos
            credentials: 'include' // Incluye cookies para autenticación
        });
        if (!response.ok) throw new Error('Error al obtener los productos'); // Lanza error si la respuesta no es exitosa
        const productos = await response.json(); // Convierte la respuesta a JSON
        mostrarProductos(productos); // Muestra los productos en la página
    } catch (error) {
        productosContainer.innerHTML = `<p class="text-danger">Error al obtener los productos.</p>`; // Muestra mensaje de error en el contenedor
        console.error(error); // Registra error en consola
    }
}

// Muestra los productos en el contenedor
function mostrarProductos(productos) {
    productosContainer.innerHTML = ''; // Limpia el contenedor de productos
    productos.forEach(producto => { // Itera sobre cada producto
        const div = document.createElement('div'); // Crea un nuevo elemento div
        div.className = 'col-md-6 col-lg-4'; // Aplica clases de Bootstrap para diseño en grilla
        div.innerHTML = `
            <div class="card h-100"> <!-- Crea una tarjeta Bootstrap -->
                <img src="http://localhost:3000${producto.imagen}" class="card-img-top img-fluid" style="height: 200px; object-fit: cover;" alt="${producto.nombre}"> <!-- Imagen del producto -->
                <div class="card-body"> <!-- Cuerpo de la tarjeta -->
                    <h5 class="card-title">${producto.nombre}</h5> <!-- Nombre del producto -->
                    <p class="card-text">$${producto.precio.toFixed(2)}</p> <!-- Precio formateado -->
                    <button class="btn btn-primary" onclick="agregarAlCarrito(${producto.id}, '${producto.nombre}', ${producto.precio})">Agregar al carrito</button> <!-- Botón para agregar al carrito -->
                </div>
            </div>`;
        productosContainer.appendChild(div); // Agrega la tarjeta al contenedor
    });
}

// Agrega un producto al carrito
function agregarAlCarrito(id, nombre, precio) {
    const productoExistente = carrito.find(item => item.id === id); // Busca si el producto ya está en el carrito
    if (productoExistente) { // Si el producto existe
        productoExistente.cantidad += 1; // Incrementa la cantidad
        productoExistente.subtotal = productoExistente.cantidad * productoExistente.precio; // Actualiza el subtotal
    } else { // Si el producto no existe
        carrito.push({ id, nombre, precio, cantidad: 1, subtotal: precio }); // Agrega un nuevo producto al carrito
    }
    actualizarCarrito(); // Actualiza la visualización del carrito
}

// Elimina un producto del carrito
function eliminarDelCarrito(index) {
    if (index < 0 || index >= carrito.length) return; // Valida que el índice sea válido
    carrito.splice(index, 1); // Elimina el producto en el índice especificado
    actualizarCarrito(); // Actualiza la visualización del carrito
}

// Actualiza la visualización del carrito
function actualizarCarrito() {
    carritoContainer.innerHTML = ''; // Limpia el contenedor del carrito
    let total = 0; // Inicializa el total del carrito

    carrito.forEach((item, index) => { // Itera sobre cada item del carrito
        const li = document.createElement('li'); // Crea un nuevo elemento de lista
        li.className = 'list-group-item d-flex justify-content-between align-items-center'; // Aplica clases de Bootstrap
        li.innerHTML = `
            <div>
                <strong>${item.nombre}</strong><br> <!-- Nombre del producto -->
                Cantidad: ${item.cantidad} x $${item.precio.toFixed(2)}<br> <!-- Cantidad y precio unitario -->
                Subtotal: $${item.subtotal.toFixed(2)} <!-- Subtotal del producto -->
            </div>
            <button class="btn btn-danger btn-sm" onclick="eliminarDelCarrito(${index})">Eliminar</button> <!-- Botón para eliminar -->
        `;
        carritoContainer.appendChild(li); // Agrega el item al contenedor del carrito
        total += item.subtotal; // Suma el subtotal al total
    });

    totalContainer.textContent = total.toFixed(2); // Muestra el total formateado con 2 decimales
}

// Cierra la sesión del usuario
async function cerrarSesion() {
    try {
        const response = await fetch('http://localhost:3000/logout', { // Envía solicitud POST para cerrar sesión
            method: 'POST', // Método HTTP
            credentials: 'include' // Incluye cookies para autenticación
        });
        const result = await response.json(); // Convierte la respuesta a JSON
        alert(result.mensaje || 'Sesión cerrada'); // Muestra mensaje de éxito o predeterminado
        window.location.href = '/login.html'; // Redirige a la página de login
    } catch (error) {
        console.error('Error al cerrar sesión', error); // Registra error en consola
    }
}

// Asocia el evento de clic al botón de logout si existe
if (logoutBtn) {
    logoutBtn.addEventListener('click', cerrarSesion); // Vincula la función cerrarSesion al botón
}

// Ejecuta la verificación de sesión al cargar la página
verificarSesion();