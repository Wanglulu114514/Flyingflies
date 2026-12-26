"use strict";

function createShop({ onOpen, onClose, onChange }) {
  const storageKey = "mosquito-panic-wallet-v1";
  const swatterPrice = 5;
  const sprayPrice = 8;
  const dialog = document.getElementById("shop");
  const get = (id) => document.getElementById(id);
  const swatterButton = get("buy-swatter");
  const sprayButton = get("buy-spray");
  const message = get("shop-message");
  const defaultMessage = "每拍中一只，赚 1 点。";
  let canSave = true;
  let wallet = loadWallet() ?? { credits: 0, swatter: false, spray: 0 };

  function loadWallet() {
    if (!canSave) return null;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) return null;
      const nonnegative = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
      return { credits: nonnegative(saved.credits), swatter: saved.swatter === true, spray: nonnegative(saved.spray) };
    } catch {
      return null;
    }
  }

  function render() {
    get("wallet").textContent = wallet.credits;
    get("shop-wallet").textContent = wallet.credits;
    get("shop-stock").textContent = `持有 ${wallet.spray}`;
    swatterButton.textContent = wallet.swatter ? "已装备" : `${swatterPrice} 点购买`;
    swatterButton.disabled = wallet.swatter || wallet.credits < swatterPrice;
    sprayButton.disabled = wallet.credits < sprayPrice;
    onChange(wallet);
  }

  function transact(change) {
    const apply = () => {
      wallet = loadWallet() ?? wallet;
      const next = change(wallet);
      if (next) {
        wallet = next;
        if (canSave) {
          try { localStorage.setItem(storageKey, JSON.stringify(wallet)); }
          catch { canSave = false; }
        }
      }
      render();
      return Boolean(next);
    };
    return navigator.locks ? navigator.locks.request(storageKey, apply) : Promise.resolve(apply());
  }

  get("shop-open").addEventListener("click", () => {
    wallet = loadWallet() ?? wallet;
    render();
    message.textContent = defaultMessage;
    onOpen();
    dialog.showModal();
  });
  get("shop-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", onClose);

  swatterButton.addEventListener("click", async () => {
    const bought = await transact((current) => !current.swatter && current.credits >= swatterPrice
      ? { ...current, credits: current.credits - swatterPrice, swatter: true }
      : null);
    message.textContent = bought ? "苍蝇拍已装备。" : "点数或库存已更新。";
  });
  sprayButton.addEventListener("click", async () => {
    const bought = await transact((current) => current.credits >= sprayPrice
      ? { ...current, credits: current.credits - sprayPrice, spray: current.spray + 1 }
      : null);
    message.textContent = bought ? "杀虫剂已入包。游戏中选中它，再点击喷洒位置。" : "当前点数不足。";
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey) return;
    wallet = loadWallet() ?? { credits: 0, swatter: false, spray: 0 };
    render();
  });

  render();
  return {
    get wallet() { return wallet; },
    get isOpen() { return dialog.open; },
    earn: (amount) => transact((current) => ({ ...current, credits: current.credits + amount })),
    useSpray: (canUse) => transact((current) => current.spray > 0 && canUse()
      ? { ...current, spray: current.spray - 1 }
      : null),
  };
}
