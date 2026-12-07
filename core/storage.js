(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});
  const SAVE_KEY = 'huayi_pet_hotel_save_v1';

  PetShop.Storage = {
    save(data) {
      try {
        global.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        return true;
      } catch (e) {
        return false;
      }
    },
    load() {
      try {
        const raw = global.localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },
    clear() {
      try {
        global.localStorage.removeItem(SAVE_KEY);
      } catch (e) {
        // ignore
      }
    }
  };
})(window);
