const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

// Настройка подключения к PostgreSQL
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'booking_system',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
});

app.post('/api/bookings/reserve', async (req, res) => {
  const { event_id, user_id } = req.body;

  if (!event_id || !user_id) {
    return res.status(400).json({
      success: false,
      error: 'Требуются поля: event_id и user_id'
    });
  }

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    const eventQuery = 'SELECT id, name, total_seats FROM events WHERE id = $1';
    const eventResult = await client.query(eventQuery, [event_id]);

    if (eventResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        error: 'Событие не найдено'
      });
    }

    const event = eventResult.rows[0];

    const duplicateQuery = `
      SELECT id FROM bookings 
      WHERE event_id = $1 AND user_id = $2
    `;
    const duplicateResult = await client.query(duplicateQuery, [event_id, user_id]);

    if (duplicateResult.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: 'Вы уже забронировали место на это событие'
      });
    }

    const bookingsCountQuery = `
      SELECT COUNT(*) as booked_count 
      FROM bookings 
      WHERE event_id = $1
      FOR UPDATE
    `;
    const bookingsCountResult = await client.query(bookingsCountQuery, [event_id]);
    const bookedCount = parseInt(bookingsCountResult.rows[0].booked_count);

    if (bookedCount >= event.total_seats) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: 'Все места на это событие уже забронированы'
      });
    }

    const insertQuery = `
      INSERT INTO bookings (event_id, user_id, created_at)
      VALUES ($1, $2, NOW())
      RETURNING id, event_id, user_id, created_at
    `;
    const insertResult = await client.query(insertQuery, [event_id, user_id]);
    const booking = insertResult.rows[0];

    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Бронирование успешно создано',
      data: {
        booking_id: booking.id,
        event_id: booking.event_id,
        event_name: event.name,
        user_id: booking.user_id,
        created_at: booking.created_at,
        available_seats: event.total_seats - bookedCount - 1
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Ошибка при бронировании:', error);
    
    return res.status(500).json({
      success: false,
      error: 'Внутренняя ошибка сервера'
    });
  } finally {
    client.release();
  }
});

app.get('/api/events', async (req, res) => {
  try {
    const query = `
      SELECT 
        e.id, 
        e.name, 
        e.total_seats,
        COUNT(b.id) as booked_seats,
        e.total_seats - COUNT(b.id) as available_seats
      FROM events e
      LEFT JOIN bookings b ON e.id = b.event_id
      GROUP BY e.id, e.name, e.total_seats
      ORDER BY e.id
    `;
    const result = await pool.query(query);
    
    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Ошибка получения событий:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка получения данных'
    });
  }
});

app.get('/api/bookings/user/:user_id', async (req, res) => {
  const { user_id } = req.params;
  
  try {
    const query = `
      SELECT 
        b.id as booking_id,
        b.event_id,
        e.name as event_name,
        b.created_at
      FROM bookings b
      JOIN events e ON b.event_id = e.id
      WHERE b.user_id = $1
      ORDER BY b.created_at DESC
    `;
    const result = await pool.query(query, [user_id]);
    
    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Ошибка получения бронирований:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка получения данных'
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  console.log(`📝 API доступен по адресу: http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM получен. Закрытие соединений...');
  pool.end(() => {
    console.log('Пул соединений закрыт');
    process.exit(0);
  });
});
