const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const session = require('express-session');
const app = express();
const port = 3000;

app.use(cors({
    origin: 'http://localhost:3000',
    credentials: true
}));
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: 'mi_clave_secreta_segura',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 30 } // 30 minutes session cookie
}));


/*const productos = [
    { id: 1, nombre: 'laptop', precio: 2599, imagen: '/public/img/lap.jpg' },
    { id: 2, nombre: 'audifonos', precio: 7599, imagen: '/public/img/audifonos.jpeg' },
    { id: 3, nombre: 'cargador laptop', precio: 2500, imagen: '/public/img/carlap.jpg' },
    { id: 4, nombre: 'cd', precio: 6999, imagen: '/public/img/cd.jpg' },
    { id: 5, nombre: 'HDMI', precio: 4900, imagen: '/public/img/HDMI.jpeg' },
    { id: 6, nombre: 'limpia pantallas', precio: 6599, imagen: '/public/img/limpa.jpg' },
    { id: 7, nombre: 'mouse', precio: 3600, imagen: '/public/img/mouse.jpeg' },
    { id: 8, nombre: 'teclado', precio: 10499, imagen: '/public/img/teclado.jpeg' },
];*/

const sesionesActivas = {};
const otps = {};
const failedAttempts = {}; // Track failed login attempts and lockout status

function verificarSesion(req, res, next) {
    if (req.session && req.session.usuario) {
        next();
    } else {
        res.status(401).json({ error: 'No autenticado' });
    }
}

// Password validation function (server-side)
function validarContrasena(contrasena) {
    if (contrasena.length < 8) {
        return { valid: false, message: 'La contraseña debe tener al menos 8 caracteres.' };
    }
    if (!/[A-Z]/.test(contrasena)) {
        return { valid: false, message: 'La contraseña debe incluir al menos una letra mayúscula.' };
    }
    if (!/[a-z]/.test(contrasena)) {
        return { valid: false, message: 'La contraseña debe incluir al menos una letra minúscula.' };
    }
    if (!/[^a-zA-Z0-9]/.test(contrasena)) {
        return { valid: false, message: 'La contraseña debe incluir al menos un carácter especial.' };
    }
    for (let i = 0; i < contrasena.length - 1; i++) {
        if (/[0-9]/.test(contrasena[i]) && /[0-9]/.test(contrasena[i + 1])) {
            const num1 = parseInt(contrasena[i]);
            const num2 = parseInt(contrasena[i + 1]);
            if (num2 === num1 + 1) {
                return { valid: false, message: 'La contraseña no puede contener números consecutivos.' };
            }
        }
    }
    for (let i = 0; i < contrasena.length - 1; i++) {
        const char1 = contrasena[i].toLowerCase();
        const char2 = contrasena[i + 1].toLowerCase();
        if (/[a-z]/.test(char1) && /[a-z]/.test(char2)) {
            if (char2.charCodeAt(0) === char1.charCodeAt(0) + 1) {
                return { valid: false, message: 'La contraseña no puede contener letras consecutivas (alfabéticamente).' };
            }
        }
    }
    return { valid: true };
}

// Registration endpoint
app.post('/api/register', (req, res) => {
    const { usuario, correo, contrasena } = req.body;

    if (!usuario || !correo || !contrasena) {
        return res.status(400).json({ mensaje: 'Faltan datos obligatorios.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(correo)) {
        return res.status(400).json({ mensaje: 'Correo electrónico inválido.' });
    }

    const passwordValidation = validarContrasena(contrasena);
    if (!passwordValidation.valid) {
        return res.status(400).json({ mensaje: passwordValidation.message });
    }

    const usuariosPath = path.join(__dirname, 'usuarios.json');
    let usuarios = [];
    try {
        usuarios = JSON.parse(fs.readFileSync(usuariosPath, 'utf8'));
    } catch (error) {
        usuarios = [];
    }

    if (usuarios.find(u => u.usuario === usuario)) {
        return res.status(400).json({ mensaje: 'El usuario ya existe.' });
    }
    if (usuarios.find(u => u.correo === correo)) {
        return res.status(400).json({ mensaje: 'El correo ya está registrado.' });
    }

    usuarios.push({ usuario, correo, contrasena });
    fs.writeFileSync(usuariosPath, JSON.stringify(usuarios, null, 2), 'utf8');

    res.json({ mensaje: 'Cuenta creada exitosamente.' });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'login.html'));
});

app.get('/index', verificarSesion, (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.get('/api/productos', verificarSesion, (req, res) => {
    res.json(productos);
});

app.get('/api/sesion', (req, res) => {
    if (req.session && req.session.usuario) {
        res.json({ autenticado: true, usuario: req.session.usuario });
    } else {
        res.json({ autenticado: false });
    }
});

app.post('/api/recuperar', (req, res) => {
    const { usuario, metodo } = req.body;
    if (!usuario || !metodo) {
        return res.status(400).json({ mensaje: 'Debe proporcionar usuario y método.' });
    }
    const usuarios = JSON.parse(fs.readFileSync(path.join(__dirname, 'usuarios.json'), 'utf8'));
    const usuarioEncontrado = usuarios.find(u => u.usuario === usuario || u.correo === usuario);
    if (!usuarioEncontrado) {
        return res.status(404).json({ mensaje: 'Usuario no encontrado.' });
    }
    const codigo = Math.floor(100000 + Math.random() * 900000).toString();
    otps[usuarioEncontrado.usuario] = {
        codigo,
        expiracion: Date.now() + 5 * 60 * 1000
    };
    const mensajeConsola = metodo === 'sms'
        ? `📩 SMS al número registrado del usuario ${usuarioEncontrado.usuario}: Su código OTP es ${codigo}`
        : metodo === 'llamada'
            ? `📞 Llamada simulada al número del usuario ${usuarioEncontrado.usuario}: Código OTP ${codigo}`
            : null;
    if (!mensajeConsola) {
        return res.status(400).json({ mensaje: 'Método no válido. Usa "sms" o "llamada".' });
    }
    console.log(mensajeConsola);
    res.json({ mensaje: `Código OTP enviado por ${metodo} (ver consola).` });
});

app.post('/api/validar-otp', (req, res) => {
    const { usuario, otp, nuevaContrasena } = req.body;
    if (!usuario || !otp || !nuevaContrasena) {
        return res.status(400).json({ mensaje: 'Faltan datos obligatorios.' });
    }
    const passwordValidation = validarContrasena(nuevaContrasena);
    if (!passwordValidation.valid) {
        return res.status(400).json({ mensaje: passwordValidation.message });
    }
    const otpGuardado = otps[usuario];
    if (!otpGuardado) {
        return res.status(400).json({ mensaje: 'No se solicitó recuperación o el código expiró.' });
    }
    if (otpGuardado.codigo !== otp) {
        return res.status(400).json({ mensaje: 'Código OTP incorrecto.' });
    }
    if (Date.now() > otpGuardado.expiracion) {
        delete otps[usuario];
        return res.status(400).json({ mensaje: 'Código OTP expirado.' });
    }
    const usuariosPath = path.join(__dirname, 'usuarios.json');
    const usuarios = JSON.parse(fs.readFileSync(usuariosPath, 'utf8'));
    const index = usuarios.findIndex(u => u.usuario === usuario);
    if (index === -1) {
        return res.status(404).json({ mensaje: 'Usuario no encontrado.' });
    }
    usuarios[index].contrasena = nuevaContrasena;
    fs.writeFileSync(usuariosPath, JSON.stringify(usuarios, null, 2), 'utf8');
    delete otps[usuario];
    // Reset failed attempts on successful password reset
    delete failedAttempts[usuario];
    res.json({ mensaje: 'Contraseña actualizada correctamente.' });
});

app.post('/api/login', (req, res) => {
    const { usuario, contrasena } = req.body;
    const usuarios = JSON.parse(fs.readFileSync(path.join(__dirname, 'usuarios.json'), 'utf8'));
    const usuarioEncontrado = usuarios.find(u =>
        (u.usuario === usuario || u.correo === usuario)
    );

    // Check if account is locked
    if (failedAttempts[usuario] && failedAttempts[usuario].lockedUntil) {
        if (Date.now() < failedAttempts[usuario].lockedUntil) {
            const remainingSeconds = Math.ceil((failedAttempts[usuario].lockedUntil - Date.now()) / 1000);
            return res.status(403).json({
                acceso: false,
                mensaje: `Cuenta bloqueada. Intenta de nuevo en ${remainingSeconds} segundos.`
            });
        } else {
            // Clear lockout if time has expired
            delete failedAttempts[usuario];
        }
    }

    if (!usuarioEncontrado || usuarioEncontrado.contrasena !== contrasena) {
        // Increment failed attempts
        failedAttempts[usuario] = failedAttempts[usuario] || { count: 0, lockedUntil: null };
        failedAttempts[usuario].count += 1;

        if (failedAttempts[usuario].count >= 3) {
            failedAttempts[usuario].lockedUntil = Date.now() + 1 * 60 * 1000; // Lock for 1 minutes
            return res.status(403).json({
                acceso: false,
                mensaje: 'Cuenta bloqueada por demasiados intentos fallidos. Intenta de nuevo en 1 minuto.'
            });
        }

        return res.status(401).json({
            acceso: false,
            mensaje: `Credenciales inválidas. Intento ${failedAttempts[usuario].count} de 3.`
        });
    }

    // Reset failed attempts on successful login
    delete failedAttempts[usuario];

    const sesionActivaID = sesionesActivas[usuarioEncontrado.usuario];
    if (sesionActivaID && sesionActivaID !== req.sessionID) {
        return res.status(403).json({
            acceso: false,
            mensaje: 'Este usuario ya inició sesión en otro dispositivo.'
        });
    }

    req.session.usuario = usuarioEncontrado.usuario;
    sesionesActivas[usuarioEncontrado.usuario] = req.sessionID;
    res.json({ acceso: true, usuario: usuarioEncontrado.usuario });
});

app.post('/logout', verificarSesion, (req, res) => {
    const usuario = req.session.usuario;
    delete sesionesActivas[usuario];
    req.session.destroy(err => {
        if (err) return res.status(500).json({ error: 'Error al cerrar sesión' });
        res.json({ mensaje: 'Sesión cerrada' });
    });
});

app.listen(port, () => {
    console.log(`Servidor corriendo en http://localhost:${port}`);
});