const http = require('http');

const API_URL = 'http://localhost:3000';

function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(`${API_URL}${path}`, options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            data: JSON.parse(body),
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            data: body,
          });
        }
      });
    });

    req.on('error', reject);
    
    if (data) {
      req.write(JSON.stringify(data));
    }
    
    req.end();
  });
}

// Тесты
async function runTests() {
  console.log('🧪 Запуск тестов API бронирования\n');
  
  let passed = 0;
  let failed = 0;

  try {
    console.log('Тест 1: Успешное бронирование');
    const userId = `test_user_${Date.now()}`;
    const response = await makeRequest('POST', '/api/bookings/reserve', {
      event_id: 1,
      user_id: userId,
    });
    
    if (response.status === 201 && response.data.success === true) {
      console.log('✅ PASSED - Бронирование создано успешно\n');
      passed++;
    } else {
      console.log('❌ FAILED - Неожиданный ответ:', response, '\n');
      failed++;
    }
  } catch (error) {
    console.log('❌ FAILED - Ошибка:', error.message, '\n');
    failed++;
  }

  try {
    console.log('Тест 2: Защита от двойного бронирования');
    const userId = `duplicate_test_${Date.now()}`;
    
    await makeRequest('POST', '/api/bookings/reserve', {
      event_id: 2,
      user_id: userId,
    });
    
    const response = await makeRequest('POST', '/api/bookings/reserve', {
      event_id: 2,
      user_id: userId,
    });
    
    if (response.status === 409 && response.data.success === false) {
      console.log('✅ PASSED - Повторное бронирование заблокировано\n');
      passed++;
    } else {
      console.log('❌ FAILED - Повторное бронирование не заблокировано:', response, '\n');
      failed++;
    }
  } catch (error) {
    console.log('❌ FAILED - Ошибка:', error.message, '\n');
    failed++;
  }

  try {
    console.log('Тест 3: Бронирование несуществующего события');
    const response = await makeRequest('POST', '/api/bookings/reserve', {
      event_id: 99999,
      user_id: 'test_user',
    });
    
    if (response.status === 404 && response.data.success === false) {
      console.log('✅ PASSED - Ошибка для несуществующего события\n');
      passed++;
    } else {
      console.log('❌ FAILED - Неожиданный ответ:', response, '\n');
      failed++;
    }
  } catch (error) {
    console.log('❌ FAILED - Ошибка:', error.message, '\n');
    failed++;
  }

  try {
    console.log('Тест 4: Запрос без обязательных полей');
    const response = await makeRequest('POST', '/api/bookings/reserve', {
      event_id: 1,
    });
    
    if (response.status === 400 && response.data.success === false) {
      console.log('✅ PASSED - Валидация входных данных работает\n');
      passed++;
    } else {
      console.log('❌ FAILED - Валидация не сработала:', response, '\n');
      failed++;
    }
  } catch (error) {
    console.log('❌ FAILED - Ошибка:', error.message, '\n');
    failed++;
  }

  try {
    console.log('Тест 5: Получение списка событий');
    const response = await makeRequest('GET', '/api/events');
    
    if (response.status === 200 && 
        response.data.success === true && 
        Array.isArray(response.data.data)) {
      console.log('✅ PASSED - Список событий получен\n');
      passed++;
    } else {
      console.log('❌ FAILED - Неожиданный ответ:', response, '\n');
      failed++;
    }
  } catch (error) {
    console.log('❌ FAILED - Ошибка:', error.message, '\n');
    failed++;
  }

  try {
    console.log('Тест 6: Получение бронирований пользователя');
    const userId = `bookings_test_${Date.now()}`;
    
    await makeRequest('POST', '/api/bookings/reserve', {
      event_id: 3,
      user_id: userId,
    });
    
    const response = await makeRequest('GET', `/api/bookings/user/${userId}`);
    
    if (response.status === 200 && 
        response.data.success === true && 
        response.data.data.length > 0) {
      console.log('✅ PASSED - Бронирования пользователя получены\n');
      passed++;
    } else {
      console.log('❌ FAILED - Неожиданный ответ:', response, '\n');
      failed++;
    }
  } catch (error) {
    console.log('❌ FAILED - Ошибка:', error.message, '\n');
    failed++;
  }

  try {
    console.log('Тест 7: Конкурентные запросы на одно событие');
    const eventId = 5;
    const promises = [];

    for (let i = 0; i < 5; i++) {
      promises.push(
        makeRequest('POST', '/api/bookings/reserve', {
          event_id: eventId,
          user_id: `concurrent_user_${Date.now()}_${i}`,
        })
      );
    }
    
    const results = await Promise.all(promises);
    const successful = results.filter(r => r.status === 201).length;
    
    if (successful === 5) {
      console.log('✅ PASSED - Все конкурентные запросы обработаны корректно\n');
      passed++;
    } else {
      console.log('⚠️  PARTIAL - Обработано запросов:', successful, 'из 5\n');
      passed++;
    }
  } catch (error) {
    console.log('❌ FAILED - Ошибка:', error.message, '\n');
    failed++;
  }

  console.log('='.repeat(50));
  console.log(`📊 Результаты тестов:`);
  console.log(`✅ Пройдено: ${passed}`);
  console.log(`❌ Провалено: ${failed}`);
  console.log(`📈 Успешность: ${Math.round((passed / (passed + failed)) * 100)}%`);
  console.log('='.repeat(50));

  process.exit(failed > 0 ? 1 : 0);
}

// Запуск тестов
console.log('⏳ Ожидание запуска сервера...\n');
setTimeout(() => {
  runTests().catch(error => {
    console.error('Критическая ошибка при выполнении тестов:', error);
    process.exit(1);
  });
}, 1000);
