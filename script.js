// script.js
const btcAmountInput = document.getElementById('btcAmount');
const purchaseDateInput = document.getElementById('purchaseDate');
const investedAmountInput = document.getElementById('investedAmount');
const resultDiv = document.getElementById('result');
const calculateBtn = document.getElementById('calculateBtn');
const rangeButtons = document.querySelectorAll('.range-buttons button');

const btcChartCtx = document.getElementById('btcChart').getContext('2d');
const priceChartCtx = document.getElementById('priceChart').getContext('2d');

let btcChart;
let priceChart;
let isLoadingSavedCalculation = false;
let globalPurchaseTimestamp = null;
let globalBtcAmount = null;

const API_KEY = '20de47a0f0509ca5a8e1ecbd29ed2d2e5a1a53d7e88682e375b361e0d2ef21ea';

function getFontSize() {
  return window.innerWidth < 400 ? 10 : 14;
}

calculateBtn.addEventListener('click', async () => {
  const btcAmount = parseFloat(btcAmountInput.value);
  const invested = parseFloat(investedAmountInput.value);
  const purchaseDate = new Date(purchaseDateInput.value);

  if (!btcAmount || !invested || !purchaseDate.getTime()) {
    resultDiv.innerText = 'Bitte alle Felder korrekt ausfüllen.';
    return;
  }

  const url = `https://min-api.cryptocompare.com/data/v2/histoday?fsym=BTC&tsym=EUR&limit=2000&toTs=${Math.floor(Date.now() / 1000)}&api_key=${API_KEY}`;

  try {
    const response = await fetch(url);
    const json = await response.json();
    const data = json.Data.Data;

    const purchaseTimestamp = Math.floor(purchaseDate.getTime() / 1000);
    globalPurchaseTimestamp = purchaseTimestamp;
    globalBtcAmount = btcAmount;

    const purchaseData = data.find(d => d.time >= purchaseTimestamp);
    if (!purchaseData) {
      resultDiv.innerText = 'Keine Daten gefunden.';
      return;
    }

    const startPrice = purchaseData.close;
    const endPrice = data[data.length - 1].close;
    const valueNow = btcAmount * endPrice;
    const profit = valueNow - invested;
    const returnPercent = ((profit / invested) * 100).toFixed(2);

    resultDiv.style.display = 'block';
    resultDiv.innerHTML = `
      <div class="resultRow"><span>Bitcoin-Kurs am Kauftag:</span><span>${startPrice.toFixed(2)} €</span></div>
      <div class="resultRow"><span>Aktueller Kurs:</span><span>${endPrice.toFixed(2)} €</span></div>
      <div class="resultRow"><span>Gekaufte Menge:</span><span>${btcAmount.toFixed(6)} BTC</span></div>
      <div class="resultRow"><span>Endwert:</span><span>${valueNow.toFixed(2)} €</span></div>
      <div class="resultRow"><span>Rendite:</span><span>${returnPercent}% (${profit.toFixed(2)} €)</span></div>
    `;

    if (!isLoadingSavedCalculation) {
      const calculation = {
        btcAmount,
        invested,
        purchaseDate: purchaseDateInput.value,
        resultHTML: resultDiv.innerHTML
      };

      const savedCalcs = JSON.parse(localStorage.getItem('calculations')) || [];
      savedCalcs.push(calculation);
      localStorage.setItem('calculations', JSON.stringify(savedCalcs));
      renderSavedCalculations();
    }

    isLoadingSavedCalculation = false;

    if (btcChart) btcChart.destroy();
    btcChart = new Chart(btcChartCtx, {
      type: 'line',
      data: {
        labels: data.map(d => new Date(d.time * 1000)),
        datasets: [{
          label: 'Wert in €',
          data: data.map(d => d.close * btcAmount),
          borderColor: '#28a745',
          borderWidth: 0.5,
          fill: true,
          backgroundColor: 'rgba(40, 167, 69, 0.1)'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: 'time',
            time: { unit: 'month' },
            ticks: { font: { size: getFontSize() } },
            title: { display: true, text: 'Datum' }
          },
          y: {
            ticks: { font: { size: getFontSize() } },
            title: { display: true, text: 'Wert in €' }
          }
        },
        plugins: {
          legend: { labels: { font: { size: getFontSize() } } }
        }
      }
    });

    // Preis-Chart unter Rendite-Chart verschieben
    const priceSection = document.getElementById('priceSection');
    const btcSection = document.getElementById('btcSection');
    btcSection.parentNode.insertBefore(priceSection, btcSection.nextSibling);

  } catch (err) {
    console.error(err);
    resultDiv.innerText = 'Fehler beim Abrufen der Daten.';
  }
});

function getRangeDays(range) {
  switch (range) {
    case '1d': return 1;
    case '7d': return 7;
    case '30d': return 30;
    case '365d': return 365;
    case 'max': return 2000;
    default: return 30;
  }
}

async function loadPriceChart(range) {
  const now = Math.floor(Date.now() / 1000);
  const days = getRangeDays(range);
  const url = `https://min-api.cryptocompare.com/data/v2/histoday?fsym=BTC&tsym=EUR&limit=${days}&toTs=${now}&api_key=${API_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  let data = json.Data.Data;

  if (globalPurchaseTimestamp) {
    data = data.filter(d => d.time >= globalPurchaseTimestamp);
  }

  if (priceChart) priceChart.destroy();

  priceChart = new Chart(priceChartCtx, {
    type: 'line',
    data: {
      labels: data.map(d => new Date(d.time * 1000)),
      datasets: [{
        label: 'BTC Preis in €',
        data: data.map(d => d.close),
        borderColor: '#007bff',
        borderWidth: 0.5,
        fill: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          type: 'time',
          time: { unit: 'day' },
          ticks: { font: { size: getFontSize() } },
          title: { display: true, text: 'Datum' }
        },
        y: {
          ticks: { font: { size: getFontSize() } },
          title: { display: true, text: 'Preis in €' }
        }
      },
      plugins: {
        legend: { labels: { font: { size: getFontSize() } } },
        tooltip: { mode: 'index', intersect: false }
      }
    }
  });
}

rangeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    rangeButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadPriceChart(btn.dataset.range);
  });
});

window.addEventListener('DOMContentLoaded', () => {
  const defaultBtn = document.querySelector('.range-buttons button[data-range="30d"]');
  if (defaultBtn) defaultBtn.click();
  renderSavedCalculations();
});

function saveCalculation(calc) {
  const existing = JSON.parse(localStorage.getItem('calculations')) || [];
  existing.push(calc);
  localStorage.setItem('calculations', JSON.stringify(existing));
  renderSavedCalculations();
}

function renderSavedCalculations() {
  const container = document.getElementById('savedCalculations');
  container.innerHTML = '';

  const savedCalcs = JSON.parse(localStorage.getItem('calculations')) || [];

  savedCalcs.forEach((calc, index) => {
    const wrapper = document.createElement('div');
    wrapper.classList.add('saved-calc-entry');

    const btn = document.createElement('button');
    btn.classList.add('saved-calc-btn');
    btn.textContent = `Invest ${index + 1} – ${calc.purchaseDate}`;
    btn.addEventListener('click', () => loadSavedCalculation(index));

    const delBtn = document.createElement('button');
    delBtn.textContent = 'X';
    delBtn.classList.add('delete-btn');
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSavedCalculation(index);
    });

    wrapper.appendChild(btn);
    wrapper.appendChild(delBtn);
    container.appendChild(wrapper);
  });
}

function loadSavedCalculation(index) {
  const savedCalcs = JSON.parse(localStorage.getItem('calculations')) || [];
  const calc = savedCalcs[index];
  if (!calc) return;

  isLoadingSavedCalculation = true;

  btcAmountInput.value = calc.btcAmount;
  investedAmountInput.value = calc.invested;
  purchaseDateInput.value = calc.purchaseDate;

  calculateBtn.click();
}

function deleteSavedCalculation(index) {
  const savedCalcs = JSON.parse(localStorage.getItem('calculations')) || [];
  savedCalcs.splice(index, 1);
  localStorage.setItem('calculations', JSON.stringify(savedCalcs));
  renderSavedCalculations();
}

function clearAllCalculations() {
  if (confirm("Möchtest du wirklich alle gespeicherten Beispiele löschen?")) {
    localStorage.removeItem('calculations');
    renderSavedCalculations();
  }
}
