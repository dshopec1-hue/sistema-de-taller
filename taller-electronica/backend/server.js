// server.js
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const path = require('path');

// Servir archivos estáticos del frontend
app.use(express.static(path.join(__dirname, '../frontend')));
// Middleware
app.use(cors());
app.use(express.json()); // Para leer JSON del frontend

// Conexión a la base de datos
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',           // Cambia si usas otro usuario
    password: 'root123',           // Cambia si tu MySQL tiene contraseña
    database: 'taller_electronica'
});

db.connect(err => {
    if (err) {
        console.error('❌ Error conectando a la base de datos:', err);
        return;
    }
    console.log('✅ Conectado a la base de datos MySQL');
});

// Ruta de prueba
app.get('/', (req, res) => {
    res.send('🔧 Backend Taller Electrónico - Funcionando correctamente');
});

// Ruta: Guardar nueva orden de trabajo
app.post('/api/ordenes', (req, res) => {
    const {
        cedula,
        nombreCliente, // Opcional, si quieres guardarlo si no existe
        id_marca,
        id_modelo,
        id_color,
        numero_serie,
        observaciones_equipo,
        fecha_ingreso,
        fecha_estimada_entrega,
        diagnostico_inicial,
        costo_estimado,
        garantia_dias
    } = req.body;

    // Validación básica
    if (!cedula || !id_marca || !id_modelo || !id_color || !fecha_ingreso || !diagnostico_inicial) {
        return res.status(400).json({
            error: 'Faltan campos obligatorios: cedula, marca, modelo, color, fecha_ingreso, diagnostico_inicial'
        });
    }

    // 1. Verificar si el cliente existe, si no, crearlo (opcional)
    const queryCliente = 'SELECT id_cliente FROM clientes WHERE cedula = ?';
    db.query(queryCliente, [cedula], (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Error al buscar cliente', details: err.message });
        }

        let id_cliente;

        if (results.length > 0) {
            // Cliente existe
            id_cliente = results[0].id_cliente;
            crearOrden();
        } else {
            // Cliente NO existe → lo creamos (opcional: podrías pedir más datos)
            const nuevoCliente = {
                cedula: cedula,
                nombre_completo: nombreCliente || 'Cliente Temporal',
                telefono: '',
                email: '',
                direccion: ''
            };

            db.query('INSERT INTO clientes SET ?', nuevoCliente, (err, result) => {
                if (err) {
                    return res.status(500).json({ error: 'Error al crear cliente', details: err.message });
                }
                id_cliente = result.insertId;
                crearOrden();
            });
        }

        function crearOrden() {
            const nuevaOrden = {
                id_cliente,
                id_marca,
                id_modelo,
                id_color,
                numero_serie: numero_serie || null,
                observaciones_equipo: observaciones_equipo || null,
                id_estado: 1, // "Recibido"
                fecha_ingreso,
                fecha_estimada_entrega: fecha_estimada_entrega || null,
                diagnostico_inicial,
                costo_estimado: costo_estimado || null,
                garantia_dias: garantia_dias || 30,
                notas: null
            };

            db.query('INSERT INTO ordenes_trabajo SET ?', nuevaOrden, (err, result) => {
                if (err) {
                    return res.status(500).json({ error: 'Error al guardar orden', details: err.message });
                }
                res.status(201).json({
                    message: '✅ Orden guardada correctamente',
                    id_orden: result.insertId
                });
            });
        }
    });
});
// Primero: Ruta para buscar cliente por cédula (con filtro)
app.get('/api/clientes', (req, res) => {
    const { cedula } = req.query;
    
    if (!cedula) {
        // Si no hay cédula, devolver todos los clientes
        const query = 'SELECT * FROM clientes ORDER BY fecha_registro DESC';
        db.query(query, (err, results) => {
            if (err) {
                console.error('Error al obtener clientes:', err);
                return res.status(500).json({ error: 'Error al obtener clientes' });
            }
            res.json(results);
        });
        return;
    }

    // Si hay cédula, buscar cliente específico
    const query = 'SELECT * FROM clientes WHERE cedula = ?';
    db.query(query, [cedula], (err, results) => {
        if (err) {
            console.error('Error al buscar cliente por cédula:', err);
            return res.status(500).json({ error: 'Error al buscar cliente' });
        }
        if (results.length === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }
        res.json(results[0]); // ¡Devuelve SOLO el cliente encontrado!
    });
});

// Después: Otras rutas de clientes (si las tienes)
// app.get('/api/clientes', ...) ← ¡ESTA RUTA NO DEBE EXISTIR OTRA VEZ!
// app.post('/api/clientes', ...)
// app.put('/api/clientes/:id', ...)
// app.delete('/api/clientes/:id', ...)
// Crear nuevo cliente
app.post('/api/clientes', (req, res) => {
    const { cedula, nombre_completo, telefono, email, direccion } = req.body;

    if (!cedula || !nombre_completo) {
        return res.status(400).json({ error: 'Cédula y nombre son obligatorios' });
    }

    const nuevoCliente = {
        cedula,
        nombre_completo,
        telefono: telefono || null,
        email: email || null,
        direccion: direccion || null
    };

    db.query('INSERT INTO clientes SET ?', nuevoCliente, (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe un cliente con esa cédula' });
            }
            return res.status(500).json({ error: 'Error al crear cliente', details: err.message });
        }
        res.status(201).json({
            message: 'Cliente creado exitosamente',
            id_cliente: result.insertId
        });
    });
});

// Actualizar cliente
app.put('/api/clientes/:id', (req, res) => {
    const { id } = req.params;
    const { cedula, nombre_completo, telefono, email, direccion } = req.body;

    if (!cedula || !nombre_completo) {
        return res.status(400).json({ error: 'Cédula y nombre son obligatorios' });
    }

    const clienteActualizado = {
        cedula,
        nombre_completo,
        telefono: telefono || null,
        email: email || null,
        direccion: direccion || null
    };

    db.query('UPDATE clientes SET ? WHERE id_cliente = ?', [clienteActualizado, id], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe otro cliente con esa cédula' });
            }
            return res.status(500).json({ error: 'Error al actualizar cliente' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }
        res.json({ message: 'Cliente actualizado correctamente' });
    });
});
// Eliminar cliente
app.delete('/api/clientes/:id', (req, res) => {
    const { id } = req.params;

    db.query('DELETE FROM clientes WHERE id_cliente = ?', [id], (err, result) => {
        if (err) {
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(400).json({ error: 'No se puede eliminar: cliente tiene órdenes asociadas' });
            }
            return res.status(500).json({ error: 'Error al eliminar cliente' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }
        res.json({ message: 'Cliente eliminado correctamente' });
    });
});
// ==================================================
// RUTA: Buscar cliente por cédula (CORREGIDA)
// ==================================================
app.get('/api/clientes', (req, res) => {
    const { cedula } = req.query;
    
    if (!cedula) {
        // Si no se proporciona cédula, devolver todos los clientes (comportamiento original)
        const query = 'SELECT * FROM clientes ORDER BY fecha_registro DESC';
        db.query(query, (err, results) => {
            if (err) {
                console.error('Error al obtener clientes:', err);
                return res.status(500).json({ error: 'Error al obtener clientes' });
            }
            res.json(results);
        });
        return;
    }

    // Si se proporciona cédula, buscar cliente específico
    const query = 'SELECT * FROM clientes WHERE cedula = ?';
    db.query(query, [cedula], (err, results) => {
        if (err) {
            console.error('Error al buscar cliente por cédula:', err);
            return res.status(500).json({ error: 'Error al buscar cliente' });
        }
        if (results.length === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }
        res.json(results[0]); // ¡Devuelve solo el primer cliente encontrado!
    });
});// ==================================================
// RUTA PARA LISTAR ÓRDENES DE TRABAJO CON RELACIONES
// ==================================================

app.get('/api/ordenes', (req, res) => {
    const query = `
        SELECT 
            ot.id_orden,
            ot.numero_serie,
            ot.observaciones_equipo,
            ot.fecha_ingreso,
            ot.fecha_estimada_entrega,
            ot.fecha_entrega,
            ot.diagnostico_inicial,
            ot.solucion_aplicada,
            ot.costo_estimado,
            ot.costo_final,
            ot.garantia_dias,
            ot.notas,
            c.cedula,
            c.nombre_completo AS cliente_nombre,
            m.nombre_marca,
            mo.nombre_modelo,
            col.nombre_color,
            er.nombre_estado,
            ot.id_estado
        FROM ordenes_trabajo ot
        JOIN clientes c ON ot.id_cliente = c.id_cliente
        JOIN marcas m ON ot.id_marca = m.id_marca
        JOIN modelos mo ON ot.id_modelo = mo.id_modelo
        JOIN colores col ON ot.id_color = col.id_color
        JOIN estados_reparacion er ON ot.id_estado = er.id_estado
        ORDER BY ot.fecha_ingreso DESC, ot.id_orden DESC
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener órdenes:', err);
            return res.status(500).json({ error: 'Error al obtener órdenes de trabajo' });
        }
        res.json(results);
    });
});
// ==================================================
// RUTA: Obtener detalles de una orden específica
// ==================================================
app.get('/api/ordenes/:id', (req, res) => {
    const { id } = req.params;

    const query = `
        SELECT 
            ot.id_orden,
            ot.numero_serie,
            ot.observaciones_equipo,
            ot.fecha_ingreso,
            ot.fecha_estimada_entrega,
            ot.fecha_entrega,
            ot.diagnostico_inicial,
            ot.solucion_aplicada,
            ot.costo_estimado,
            ot.costo_final,
            ot.garantia_dias,
            ot.notas,
            ot.id_estado,
            c.id_cliente,
            c.cedula,
            c.nombre_completo AS cliente_nombre,
            c.telefono AS cliente_telefono,
            c.email AS cliente_email,
            m.nombre_marca,
            mo.nombre_modelo,
            col.nombre_color,
            er.nombre_estado AS estado_nombre
        FROM ordenes_trabajo ot
        JOIN clientes c ON ot.id_cliente = c.id_cliente
        JOIN marcas m ON ot.id_marca = m.id_marca
        JOIN modelos mo ON ot.id_modelo = mo.id_modelo
        JOIN colores col ON ot.id_color = col.id_color
        JOIN estados_reparacion er ON ot.id_estado = er.id_estado
        WHERE ot.id_orden = ?
    `;

    db.query(query, [id], (err, results) => {
        if (err) {
            console.error('Error al obtener detalle de orden:', err);
            return res.status(500).json({ error: 'Error al obtener detalles de la orden' });
        }
        if (results.length === 0) {
            return res.status(404).json({ error: 'Orden no encontrada' });
        }
        res.json(results[0]);
    });
});

// ==================================================
// RUTA: Actualizar orden (estado, diagnóstico, costo, etc.)
// ==================================================
app.put('/api/ordenes/:id', (req, res) => {
    const { id } = req.params;
    const {
        id_estado,
        diagnostico_inicial,
        solucion_aplicada,
        costo_estimado,
        costo_final,
        fecha_estimada_entrega,
        fecha_entrega,
        garantia_dias,
        notas
    } = req.body;

    const actualizaciones = {
        id_estado: id_estado || null,
        diagnostico_inicial: diagnostico_inicial || null,
        solucion_aplicada: solucion_aplicada || null,
        costo_estimado: costo_estimado ? parseFloat(costo_estimado) : null,
        costo_final: costo_final ? parseFloat(costo_final) : null,
        fecha_estimada_entrega: fecha_estimada_entrega || null,
        fecha_entrega: fecha_entrega || null,
        garantia_dias: garantia_dias || 30,
        notas: notas || null
    };

    db.query('UPDATE ordenes_trabajo SET ? WHERE id_orden = ?', [actualizaciones, id], (err, result) => {
        if (err) {
            console.error('Error al actualizar orden:', err);
            return res.status(500).json({ error: 'Error al actualizar la orden' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Orden no encontrada' });
        }
        res.json({ message: 'Orden actualizada correctamente' });
    });
});

// ==================================================
// RUTA: Obtener componentes del inventario (para seleccionar en detalle)
// ==================================================
app.post('/api/componentes', (req, res) => {
    const {
        nombre_componente,
        descripcion,
        stock,
        stock_minimo,
        precio_unitario,
        ubicacion_almacen
    } = req.body;

    if (!nombre_componente) {
        return res.status(400).json({ error: 'El nombre del componente es obligatorio' });
    }

    const nuevoComponente = {
        nombre_componente,
        descripcion: descripcion || null,
        stock: stock || 0,
        stock_minimo: stock_minimo || 5,
        precio_unitario: precio_unitario || null,
        ubicacion_almacen: ubicacion_almacen || null
    };

    db.query('INSERT INTO componentes SET ?', nuevoComponente, (err, result) => {
        if (err) {
            console.error('❌ Error al crear componente:', err);
            return res.status(500).json({ error: 'Error al crear componente' });
        }
        console.log('✅ Componente creado con ID:', result.insertId);
        res.status(201).json({
            message: 'Componente creado',
            id: result.insertId
        });
    });
});
// ==================================================
// RUTA: Registrar componentes usados en una orden
// ==================================================
app.post('/api/ordenes/:id/componentes', (req, res) => {
    const { id } = req.params;
    const { id_componente, cantidad } = req.body;

    if (!id_componente || !cantidad || cantidad <= 0) {
        return res.status(400).json({ error: 'Componente y cantidad válida son requeridos' });
    }

    // Verificar si hay suficiente stock
    const queryStock = 'SELECT stock FROM componentes WHERE id_componente = ?';
    db.query(queryStock, [id_componente], (err, results) => {
        if (err) return res.status(500).json({ error: 'Error al verificar stock' });
        if (results.length === 0) return res.status(404).json({ error: 'Componente no encontrado' });

        const stockActual = results[0].stock;
        if (stockActual < cantidad) {
            return res.status(400).json({ error: `Stock insuficiente. Disponible: ${stockActual}` });
        }

        // Registrar uso
        const uso = {
            id_orden: id,
            id_componente: id_componente,
            cantidad: cantidad
        };

        db.query('INSERT INTO componentes_usados SET ?', uso, (err, result) => {
            if (err) {
                console.error('Error al registrar componente usado:', err);
                return res.status(500).json({ error: 'Error al registrar componente' });
            }

            // Reducir stock
            db.query(
                'UPDATE componentes SET stock = stock - ? WHERE id_componente = ?',
                [cantidad, id_componente],
                (err) => {
                    if (err) {
                        console.error('Error al actualizar stock:', err);
                        return res.status(500).json({ error: 'Error al actualizar stock' });
                    }
                    res.status(201).json({ message: 'Componente registrado y stock actualizado' });
                }
            );
        });
    });
});

// ==================================================
// RUTA: Obtener componentes usados en una orden
// ==================================================
app.get('/api/ordenes/:id/componentes', (req, res) => {
    const { id } = req.params;

    const query = `
        SELECT 
            cu.id_uso,
            cu.cantidad,
            c.nombre_componente,
            c.precio_unitario
        FROM componentes_usados cu
        JOIN componentes c ON cu.id_componente = c.id_componente
        WHERE cu.id_orden = ?
        ORDER BY cu.id_uso DESC
    `;

    db.query(query, [id], (err, results) => {
        if (err) {
            console.error('Error al obtener componentes usados:', err);
            return res.status(500).json({ error: 'Error al cargar componentes usados' });
        }
        res.json(results);
    });
});
// ==================================================
// RUTAS PARA CONFIGURACIÓN DEL TALLER
// ==================================================

// Obtener configuración actual
app.get('/api/configuracion', (req, res) => {
    const query = 'SELECT * FROM configuracion_taller ORDER BY id_config DESC LIMIT 1';
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: 'Error al obtener configuración' });
        if (results.length === 0) {
            return res.status(404).json({ error: 'Configuración no encontrada' });
        }
        res.json(results[0]);
    });
});

// Actualizar configuración
app.put('/api/configuracion', (req, res) => {
    const {
        nombre_taller,
        logo_base64,
        color_primario,
        color_secundario,
        color_exito,
        texto_pie_pagina
    } = req.body;

    const query = `
        INSERT INTO configuracion_taller 
        (nombre_taller, logo_base64, color_primario, color_secundario, color_exito, texto_pie_pagina)
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
        nombre_taller = VALUES(nombre_taller),
        logo_base64 = VALUES(logo_base64),
        color_primario = VALUES(color_primario),
        color_secundario = VALUES(color_secundario),
        color_exito = VALUES(color_exito),
        texto_pie_pagina = VALUES(texto_pie_pagina)
    `;

    // Si no hay logo, mantener el existente
    const logo = logo_base64 || null;

    db.query(query, [
        nombre_taller || 'TALLER ELECTRÓNICO',
        logo,
        color_primario || '#007bff',
        color_secundario || '#6c757d',
        color_exito || '#28a745',
        texto_pie_pagina || 'Esta orden no es factura. El equipo se entrega previa cancelación del saldo pendiente.'
    ], (err, result) => {
        if (err) return res.status(500).json({ error: 'Error al actualizar configuración' });
        res.json({ message: 'Configuración actualizada correctamente' });
    });
});
// ==================================================
// RUTA PÚBLICA: Obtener estado de orden para seguimiento
// ==================================================
app.get('/api/seguimiento/:id', (req, res) => {
    const { id } = req.params;

    const query = `
        SELECT 
            ot.id_orden,
            ot.fecha_ingreso,
            ot.fecha_estimada_entrega,
            ot.diagnostico_inicial,
            ot.costo_estimado,
            ot.costo_final,
            c.nombre_completo AS cliente_nombre,
            c.cedula,
            m.nombre_marca,
            mo.nombre_modelo,
            col.nombre_color,
            er.nombre_estado,
            er.id_estado
        FROM ordenes_trabajo ot
        JOIN clientes c ON ot.id_cliente = c.id_cliente
        JOIN marcas m ON ot.id_marca = m.id_marca
        JOIN modelos mo ON ot.id_modelo = mo.id_modelo
        JOIN colores col ON ot.id_color = col.id_color
        JOIN estados_reparacion er ON ot.id_estado = er.id_estado
        WHERE ot.id_orden = ?
    `;

    db.query(query, [id], (err, results) => {
        if (err) {
            console.error('Error al obtener seguimiento:', err);
            return res.status(500).json({ error: 'Error al obtener información de la orden' });
        }
        if (results.length === 0) {
            return res.status(404).json({ error: 'Orden no encontrada' });
        }
        res.json(results[0]);
    });
});
// Ruta para la página principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});
// ==================================================
// RUTAS PARA MARCAS
// ==================================================

// Obtener todas las marcas
app.get('/api/marcas', (req, res) => {
    const query = 'SELECT * FROM marcas ORDER BY nombre_marca ASC';
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: 'Error al obtener marcas' });
        res.json(results);
    });
});

// Crear nueva marca
app.post('/api/marcas', (req, res) => {
    const { nombre_marca } = req.body;
    if (!nombre_marca) {
        return res.status(400).json({ error: 'El nombre de la marca es obligatorio' });
    }

    db.query('INSERT INTO marcas (nombre_marca) VALUES (?)', [nombre_marca], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe una marca con ese nombre' });
            }
            return res.status(500).json({ error: 'Error al crear marca' });
        }
        res.status(201).json({ message: 'Marca creada', id: result.insertId });
    });
});

// Actualizar marca
app.put('/api/marcas/:id', (req, res) => {
    const { id } = req.params;
    const { nombre_marca } = req.body;
    if (!nombre_marca) {
        return res.status(400).json({ error: 'El nombre de la marca es obligatorio' });
    }

    db.query('UPDATE marcas SET nombre_marca = ? WHERE id_marca = ?', [nombre_marca, id], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe otra marca con ese nombre' });
            }
            return res.status(500).json({ error: 'Error al actualizar marca' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Marca no encontrada' });
        }
        res.json({ message: 'Marca actualizada' });
    });
});

// Eliminar marca
app.delete('/api/marcas/:id', (req, res) => {
    const { id } = req.params;

    db.query('DELETE FROM marcas WHERE id_marca = ?', [id], (err, result) => {
        if (err) {
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(400).json({ error: 'No se puede eliminar: hay modelos o órdenes asociadas a esta marca' });
            }
            return res.status(500).json({ error: 'Error al eliminar marca' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Marca no encontrada' });
        }
        res.json({ message: 'Marca eliminada' });
    });
});
// ==================================================
// RUTAS PARA MODELOS
// ==================================================

// Obtener todos los modelos (con nombre de marca)
app.get('/api/modelos', (req, res) => {
    const query = `
        SELECT m.id_modelo, m.nombre_modelo, m.id_marca, mar.nombre_marca
        FROM modelos m
        JOIN marcas mar ON m.id_marca = mar.id_marca
        ORDER BY mar.nombre_marca, m.nombre_modelo ASC
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: 'Error al obtener modelos' });
        res.json(results);
    });
});

// Crear nuevo modelo
app.post('/api/modelos', (req, res) => {
    const { nombre_modelo, id_marca } = req.body;
    if (!nombre_modelo || !id_marca) {
        return res.status(400).json({ error: 'Nombre del modelo y marca son obligatorios' });
    }

    db.query('INSERT INTO modelos (nombre_modelo, id_marca) VALUES (?, ?)', [nombre_modelo, id_marca], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe ese modelo para esta marca' });
            }
            return res.status(500).json({ error: 'Error al crear modelo' });
        }
        res.status(201).json({ message: 'Modelo creado', id: result.insertId });
    });
});

// Actualizar modelo
app.put('/api/modelos/:id', (req, res) => {
    const { id } = req.params;
    const { nombre_modelo, id_marca } = req.body;
    if (!nombre_modelo || !id_marca) {
        return res.status(400).json({ error: 'Nombre del modelo y marca son obligatorios' });
    }

    db.query('UPDATE modelos SET nombre_modelo = ?, id_marca = ? WHERE id_modelo = ?', [nombre_modelo, id_marca, id], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe ese modelo para esta marca' });
            }
            return res.status(500).json({ error: 'Error al actualizar modelo' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Modelo no encontrado' });
        }
        res.json({ message: 'Modelo actualizado' });
    });
});

// Eliminar modelo
app.delete('/api/modelos/:id', (req, res) => {
    const { id } = req.params;

    db.query('DELETE FROM modelos WHERE id_modelo = ?', [id], (err, result) => {
        if (err) {
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(400).json({ error: 'No se puede eliminar: hay órdenes asociadas a este modelo' });
            }
            return res.status(500).json({ error: 'Error al eliminar modelo' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Modelo no encontrado' });
        }
        res.json({ message: 'Modelo eliminado' });
    });
});
// ==================================================
// RUTAS PARA COLORES
// ==================================================

// Obtener todos los colores
app.get('/api/colores', (req, res) => {
    const query = 'SELECT * FROM colores ORDER BY nombre_color ASC';
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: 'Error al obtener colores' });
        res.json(results);
    });
});

// Crear nuevo color
app.post('/api/colores', (req, res) => {
    const { nombre_color, codigo_hex } = req.body;
    if (!nombre_color) {
        return res.status(400).json({ error: 'El nombre del color es obligatorio' });
    }

    db.query('INSERT INTO colores (nombre_color, codigo_hex) VALUES (?, ?)', [nombre_color, codigo_hex || null], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe un color con ese nombre' });
            }
            return res.status(500).json({ error: 'Error al crear color' });
        }
        res.status(201).json({ message: 'Color creado', id: result.insertId });
    });
});

// Actualizar color
app.put('/api/colores/:id', (req, res) => {
    const { id } = req.params;
    const { nombre_color, codigo_hex } = req.body;
    if (!nombre_color) {
        return res.status(400).json({ error: 'El nombre del color es obligatorio' });
    }

    db.query('UPDATE colores SET nombre_color = ?, codigo_hex = ? WHERE id_color = ?', [nombre_color, codigo_hex || null, id], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.status(400).json({ error: 'Ya existe otro color con ese nombre' });
            }
            return res.status(500).json({ error: 'Error al actualizar color' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Color no encontrado' });
        }
        res.json({ message: 'Color actualizado' });
    });
});

// Eliminar color
app.delete('/api/colores/:id', (req, res) => {
    const { id } = req.params;

    db.query('DELETE FROM colores WHERE id_color = ?', [id], (err, result) => {
        if (err) {
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(400).json({ error: 'No se puede eliminar: hay órdenes asociadas a este color' });
            }
            return res.status(500).json({ error: 'Error al eliminar color' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Color no encontrado' });
        }
        res.json({ message: 'Color eliminado' });
    });
});
// ==================================================
// RUTA: Dashboard - Resumen de órdenes por estado
// ==================================================
app.get('/api/dashboard/resumen-ordenes', (req, res) => {
    const query = `
        SELECT 
            er.nombre_estado,
            COUNT(*) as total
        FROM ordenes_trabajo ot
        JOIN estados_reparacion er ON ot.id_estado = er.id_estado
        GROUP BY er.id_estado, er.nombre_estado
        ORDER BY er.id_estado ASC
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener resumen de órdenes:', err);
            return res.status(500).json({ error: 'Error al obtener resumen de órdenes' });
        }
        res.json(results);
    });
});
// ==================================================
// RUTA: Dashboard - Top 5 marcas más reparadas
// ==================================================
app.get('/api/dashboard/top-marcas', (req, res) => {
    const query = `
        SELECT 
            m.nombre_marca,
            COUNT(*) as total_reparaciones
        FROM ordenes_trabajo ot
        JOIN marcas m ON ot.id_marca = m.id_marca
        GROUP BY m.id_marca, m.nombre_marca
        ORDER BY total_reparaciones DESC
        LIMIT 5
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener top marcas:', err);
            return res.status(500).json({ error: 'Error al obtener top marcas' });
        }
        res.json(results);
    });
});

// ==================================================
// RUTA: Dashboard - Top 5 clientes frecuentes
// ==================================================
app.get('/api/dashboard/top-clientes', (req, res) => {
    const query = `
        SELECT 
            c.nombre_completo,
            c.cedula,
            COUNT(*) as total_ordenes
        FROM ordenes_trabajo ot
        JOIN clientes c ON ot.id_cliente = c.id_cliente
        GROUP BY c.id_cliente, c.nombre_completo, c.cedula
        ORDER BY total_ordenes DESC
        LIMIT 5
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener top clientes:', err);
           return res.status(500).json({ error: 'Error al obtener top clientes' });
        }
        res.json(results);
    });
});

// ==================================================
// RUTA: Dashboard - Top 5 componentes más usados
// ==================================================
app.get('/api/dashboard/top-componentes', (req, res) => {
    const query = `
        SELECT 
            c.nombre_componente,
            SUM(cu.cantidad) as total_usado
        FROM componentes_usados cu
        JOIN componentes c ON cu.id_componente = c.id_componente
        GROUP BY c.id_componente, c.nombre_componente
        ORDER BY total_usado DESC
        LIMIT 5
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener top componentes:', err);
            return res.status(500).json({ error: 'Error al obtener top componentes' });
        }
        res.json(results);
    });
});
// ==================================================
// RUTA: Dashboard - Órdenes pendientes de entrega
// ==================================================
app.get('/api/dashboard/ordenes-pendientes', (req, res) => {
    const query = `
        SELECT 
            ot.id_orden,
            ot.fecha_estimada_entrega,
            c.nombre_completo AS cliente,
            m.nombre_marca,
            mo.nombre_modelo
        FROM ordenes_trabajo ot
        JOIN clientes c ON ot.id_cliente = c.id_cliente
        JOIN marcas m ON ot.id_marca = m.id_marca
        JOIN modelos mo ON ot.id_modelo = mo.id_modelo
        WHERE ot.id_estado IN (1, 2, 3, 4) -- Recibido, Diagnóstico, Reparación, Listo
        AND ot.fecha_estimada_entrega BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
        ORDER BY ot.fecha_estimada_entrega ASC
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener órdenes pendientes:', err);
            return res.status(500).json({ error: 'Error al obtener órdenes pendientes' });
        }
        res.json(results);
    });
});
// ==================================================
// RUTA: Dashboard - Ingresos mensuales (usando ordenes_trabajo)
// ==================================================
app.get('/api/dashboard/ingresos-mensuales', (req, res) => {
    const query = `
        SELECT 
            YEAR(fecha_ingreso) as anio,
            MONTH(fecha_ingreso) as mes,
            SUM(costo_final) as ingresos
        FROM ordenes_trabajo
        WHERE costo_final IS NOT NULL
        AND YEAR(fecha_ingreso) >= YEAR(CURDATE()) - 1
        GROUP BY YEAR(fecha_ingreso), MONTH(fecha_ingreso)
        ORDER BY anio DESC, mes DESC
        LIMIT 12
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener ingresos mensuales:', err);
            return res.status(500).json({ error: 'Error al obtener ingresos mensuales' });
        }
        res.json(results);
    });
});

// ==================================================
// RUTA: Obtener todos los componentes
// ==================================================
app.get('/api/componentes', (req, res) => {
    const query = `
        SELECT 
            id_componente,
            nombre_componente,
            descripcion,
            stock,
            stock_minimo,
            precio_unitario,
            ubicacion_almacen
        FROM componentes
        ORDER BY nombre_componente ASC
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error('Error al obtener componentes:', err);
            return res.status(500).json({ error: 'Error al obtener componentes' });
        }
        res.json(results);
    });
});
// ==================================================
// RUTA: Crear nuevo componente
// ==================================================
app.post('/api/componentes', (req, res) => {
    const {
        nombre_componente,
        descripcion,
        stock,
        stock_minimo,
        precio_unitario,
        ubicacion_almacen
    } = req.body;

    if (!nombre_componente) {
        return res.status(400).json({ error: 'El nombre del componente es obligatorio' });
    }

    const nuevoComponente = {
        nombre_componente,
        descripcion: descripcion || null,
        stock: stock || 0,
        stock_minimo: stock_minimo || 5,
        precio_unitario: precio_unitario || null,
        ubicacion_almacen: ubicacion_almacen || null
    };

    db.query('INSERT INTO componentes SET ?', nuevoComponente, (err, result) => {
        if (err) {
            console.error('❌ Error al crear componente:', err); // ¡Verifica este error!
            return res.status(500).json({ error: 'Error al crear componente' });
        }
        console.log('✅ Componente creado con ID:', result.insertId);
        res.status(201).json({
            message: 'Componente creado',
            id: result.insertId
        });
    });
});

// ==================================================
// RUTA: Actualizar componente
// ==================================================
app.put('/api/componentes/:id', (req, res) => {
    const { id } = req.params;
    const {
        nombre_componente,
        descripcion,
        stock,
        stock_minimo,
        precio_unitario,
        ubicacion_almacen
    } = req.body;

    if (!nombre_componente) {
        return res.status(400).json({ error: 'El nombre del componente es obligatorio' });
    }

    const componenteActualizado = {
        nombre_componente,
        descripcion: descripcion || null,
        stock: stock !== undefined ? stock : null,
        stock_minimo: stock_minimo || null,
        precio_unitario: precio_unitario || null,
        ubicacion_almacen: ubicacion_almacen || null
    };

    // Eliminar campos undefined para no sobrescribir con NULL
    Object.keys(componenteActualizado).forEach(key => 
        componenteActualizado[key] === null && delete componenteActualizado[key]
    );

    db.query('UPDATE componentes SET ? WHERE id_componente = ?', [componenteActualizado, id], (err, result) => {
        if (err) {
            console.error('Error al actualizar componente:', err);
            return res.status(500).json({ error: 'Error al actualizar componente' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Componente no encontrado' });
        }
        res.json({ message: 'Componente actualizado' });
    });
});
// ==================================================
// RUTA: Eliminar componente
// ==================================================
app.delete('/api/componentes/:id', (req, res) => {
    const { id } = req.params;

    db.query('DELETE FROM componentes WHERE id_componente = ?', [id], (err, result) => {
        if (err) {
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(400).json({ error: 'No se puede eliminar: hay órdenes que usan este componente' });
            }
            console.error('Error al eliminar componente:', err);
            return res.status(500).json({ error: 'Error al eliminar componente' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Componente no encontrado' });
        }
        res.json({ message: 'Componente eliminado' });
    });
});
// ==================================================
// RUTA: Actualizar stock de componente
// ==================================================
app.patch('/api/componentes/:id/stock', (req, res) => {
    const { id } = req.params;
    const { cantidad } = req.body; // Puede ser positiva (ingreso) o negativa (salida)

    if (cantidad === undefined || cantidad === 0) {
        return res.status(400).json({ error: 'La cantidad debe ser un número diferente de cero' });
    }

    const query = `
        UPDATE componentes 
        SET stock = stock + ?
        WHERE id_componente = ?
    `;

    db.query(query, [cantidad, id], (err, result) => {
        if (err) {
            console.error('Error al actualizar stock:', err);
            return res.status(500).json({ error: 'Error al actualizar stock' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Componente no encontrado' });
        }
        res.json({ message: 'Stock actualizado' });
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});