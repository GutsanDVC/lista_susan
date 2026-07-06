/* ============================================
   storage.js - Gestión de persistencia de datos
   Usa localStorage como almacenamiento principal.
   Permite importar/exportar JSON para backups.
   ============================================ */

const Storage = (() => {
  // Clave principal en localStorage
  const STORAGE_KEY = 'birthday_wishlist';

  // Datos semilla que se cargan la primera vez
  const SEED_DATA = [
    {
      id: 'seed-1',
      title: 'Audífonos Bluetooth Sony WH-1000XM5',
      url: 'https://www.sony.com/es/electronics/auriculares/wh-1000xm5',
      image: 'https://dummyimage.com/600x400/e91e63/ffffff&text=Sony+WH-1000XM5',
      description: 'Los audífonos con mejor cancelación de ruido del mercado. ¡Perfectos para concentration!',
      priority: 'high',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'seed-2',
      title: 'Set de LEGO Botanical Collection',
      url: 'https://www.lego.com/es-es/collections/botanical-collection',
      image: 'https://dummyimage.com/600x400/4caf50/ffffff&text=LEGO+Botanical',
      description: 'La colección de plantas de LEGO. Relax y diversión asegurada.',
      priority: 'medium',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'seed-3',
      title: 'Kindle Paperwhite',
      url: 'https://www.amazon.com/kindle-paperwhite',
      image: 'https://dummyimage.com/600x400/ff9800/ffffff&text=Kindle+Paperwhite',
      description: 'Para leer en la playa sin que se me dañe un libro.',
      priority: 'low',
      createdAt: new Date().toISOString(),
    },
  ];

  /**
   * Carga los deseos desde localStorage.
   * Si no existen, carga los datos semilla.
   * @returns {Array} Lista de deseos
   */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        // Validar que sea un array
        if (Array.isArray(data)) {
          return data;
        }
      }
    } catch (err) {
      console.error('Error al cargar datos:', err);
    }

    // Primera vez: cargar datos semilla
    save(SEED_DATA);
    return [...SEED_DATA];
  }

  /**
   * Guarda la lista de deseos en localStorage
   * @param {Array} wishes - Array de deseos a guardar
   */
  function save(wishes) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
    } catch (err) {
      console.error('Error al guardar datos:', err);
      Utils.showToast('Error al guardar. El almacenamiento está lleno.', 'error');
    }
  }

  /**
   * Agrega un nuevo deseo a la lista
   * @param {Object} wish - Objeto con los datos del deseo (sin id)
   * @returns {Object} Deseo con ID asignado
   */
  function add(wish) {
    const wishes = load();
    const newWish = {
      ...wish,
      id: Utils.generateId(),
      createdAt: new Date().toISOString(),
    };
    wishes.push(newWish);
    save(wishes);
    return newWish;
  }

  /**
   * Actualiza un deseo existente
   * @param {string} id - ID del deseo a actualizar
   * @param {Object} updates - Campos a actualizar
   * @returns {Object|null} Deseo actualizado o null si no se encontró
   */
  function update(id, updates) {
    const wishes = load();
    const index = wishes.findIndex(w => w.id === id);
    if (index === -1) return null;

    wishes[index] = { ...wishes[index], ...updates, updatedAt: new Date().toISOString() };
    save(wishes);
    return wishes[index];
  }

  /**
   * Elimina un deseo por su ID
   * @param {string} id - ID del deseo a eliminar
   * @returns {boolean} true si se eliminó, false si no se encontró
   */
  function remove(id) {
    const wishes = load();
    const filtered = wishes.filter(w => w.id !== id);
    if (filtered.length === wishes.length) return false;
    save(filtered);
    return true;
  }

  /**
   * Elimina todos los deseos
   */
  function clear() {
    save([]);
  }

  /**
   * Exporta los deseos como string JSON para descarga
   * @returns {string} JSON formateado
   */
  function exportJson() {
    const wishes = load();
    return JSON.stringify(wishes, null, 2);
  }

  /**
   * Importa deseos desde un string JSON
   * Reemplaza completamente la lista actual
   * @param {string} jsonString - String JSON a importar
   * @returns {{success: boolean, count: number, error?: string}}
   */
  function importJson(jsonString) {
    try {
      const data = JSON.parse(jsonString);

      if (!Array.isArray(data)) {
        return { success: false, count: 0, error: 'El archivo no contiene un array válido.' };
      }

      // Validar y sanitizar cada item
      const validWishes = data
        .filter(item => item && typeof item === 'object' && item.title)
        .map(item => ({
          id: item.id || Utils.generateId(),
          title: String(item.title).trim(),
          url: String(item.url || '').trim(),
          image: String(item.image || '').trim(),
          description: String(item.description || '').trim(),
          priority: ['low', 'medium', 'high'].includes(item.priority)
            ? item.priority
            : 'medium',
          createdAt: item.createdAt || new Date().toISOString(),
        }));

      save(validWishes);
      return { success: true, count: validWishes.length };
    } catch (err) {
      return { success: false, count: 0, error: `Error al leer el archivo: ${err.message}` };
    }
  }

  /**
   * Descarga un archivo JSON con los datos actuales
   * @param {string} filename - Nombre del archivo a descargar
   */
  function downloadJson(filename = 'wishlista-cumpleanos.json') {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Funciones públicas
  return {
    load,
    save,
    add,
    update,
    remove,
    clear,
    exportJson,
    importJson,
    downloadJson,
  };
})();
