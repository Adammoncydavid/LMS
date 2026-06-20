import { formatCurrency, formatDate } from '../utils/ui.js'

export async function renderDashboard() {
  const content = document.getElementById('page-content')
  content.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:200px"><div class="loading-spinner"></div></div>'

  try {
    const [stats, trend, categories, activity] = await Promise.all([
      window.api.reports.dashboard(),
      window.api.reports.circulationTrend(7),
      window.api.reports.categoryDistribution(),
      window.api.reports.recentActivity(10)
    ])

    content.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Dashboard</h1>
          <p class="page-subtitle">Library overview and quick stats</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="location.hash='/circulation/issue'">📤 Issue Book</button>
          <button class="btn btn-secondary" onclick="location.hash='/circulation/return'">📥 Return Book</button>
        </div>
      </div>

      <div class="stat-grid">
        ${statCard('📚', 'Total Books', stats.totalBooks, 'blue', 0)}
        ${statCard('✅', 'Available', stats.availableCopies, 'green', 1)}
        ${statCard('📤', 'Issued', stats.issuedCopies, 'blue', 2)}
        ${statCard('🔖', 'Reserved', stats.reservedCopies, 'purple', 3)}
        ${statCard('❌', 'Lost', stats.lostCopies, 'red', 4)}
        ${statCard('⚠️', 'Damaged', stats.damagedCopies, 'orange', 5)}
        ${statCard('⏰', 'Overdue', stats.overdueCount, 'red', 6)}
        ${statCard('👥', 'Active Members', stats.activeMembers, 'cyan', 7)}
        ${statCard('📤', "Today's Issues", stats.todayIssues, 'blue', 8)}
        ${statCard('📥', "Today's Returns", stats.todayReturns, 'green', 9)}
        ${statCard('🆕', 'New Arrivals', stats.newArrivals, 'purple', 10)}
        ${statCard('💰', 'Fine Collection', formatCurrency(stats.todayCollection), 'orange', 11)}
      </div>

      <div class="chart-grid">
        <div class="card">
          <div class="card-header">
            <div class="card-title">Circulation Trend (7 Days)</div>
          </div>
          <div class="chart-container">
            <canvas id="trend-chart" height="220"></canvas>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <div class="card-title">Books by Category</div>
          </div>
          <div class="chart-container">
            <canvas id="category-chart" height="220"></canvas>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Recent Activity</div>
        </div>
        <div style="max-height:300px;overflow-y:auto">
          ${activity.length === 0 ? '<div class="empty-state"><div class="empty-state-text">No recent activity</div></div>' :
            activity.map(a => {
              let details = {}
              try { details = JSON.parse(a.details || '{}') } catch(e) {}
              return `
                <div style="display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid var(--border)">
                  <div style="width:32px;height:32px;border-radius:var(--radius-md);background:var(--accent-light);display:flex;align-items:center;justify-content:center;font-size:14px">
                    ${a.action === 'issue' ? '📤' : a.action === 'return' ? '📥' : '📝'}
                  </div>
                  <div style="flex:1">
                    <div style="font-size:var(--font-sm);font-weight:600">${a.action.charAt(0).toUpperCase() + a.action.slice(1)}: ${details.bookTitle || a.entity_type}</div>
                    <div style="font-size:var(--font-xs);color:var(--text-secondary)">${details.memberName || ''} ${details.barcode ? '• ' + details.barcode : ''}</div>
                  </div>
                  <div style="font-size:var(--font-xs);color:var(--text-tertiary)">${formatDate(a.created_at)}</div>
                </div>
              `
            }).join('')}
        </div>
      </div>
    `

    // Render charts
    renderCharts(trend, categories)

  } catch (err) {
    console.error('Dashboard error:', err)
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">Error loading dashboard</div><div class="empty-state-text">${err.message}</div></div>`
  }
}

function statCard(icon, label, value, color, delay) {
  return `
    <div class="stat-card" style="animation-delay:${delay * 50}ms">
      <div class="stat-icon ${color}">${icon}</div>
      <div class="stat-info">
        <div class="stat-label">${label}</div>
        <div class="stat-value">${value}</div>
      </div>
    </div>
  `
}

async function renderCharts(trend, categories) {
  // Dynamically import Chart.js
  const { Chart, registerables } = await import('chart.js')
  Chart.register(...registerables)

  const style = getComputedStyle(document.documentElement)
  const accent = style.getPropertyValue('--chart-1').trim()
  const green = style.getPropertyValue('--chart-2').trim()
  const textSecondary = style.getPropertyValue('--text-secondary').trim()
  const border = style.getPropertyValue('--border').trim()

  // Trend chart
  const trendCtx = document.getElementById('trend-chart')
  if (trendCtx) {
    new Chart(trendCtx, {
      type: 'line',
      data: {
        labels: trend.map(t => {
          const d = new Date(t.date)
          return d.toLocaleDateString('en-US', { weekday: 'short' })
        }),
        datasets: [
          {
            label: 'Issues',
            data: trend.map(t => t.issues),
            borderColor: accent,
            backgroundColor: accent + '20',
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 4,
            pointBackgroundColor: accent
          },
          {
            label: 'Returns',
            data: trend.map(t => t.returns),
            borderColor: green,
            backgroundColor: green + '20',
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 4,
            pointBackgroundColor: green
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { color: textSecondary, usePointStyle: true, padding: 16 } } },
        scales: {
          x: { grid: { color: border }, ticks: { color: textSecondary } },
          y: { beginAtZero: true, grid: { color: border }, ticks: { color: textSecondary, stepSize: 1 } }
        }
      }
    })
  }

  // Category chart
  const catCtx = document.getElementById('category-chart')
  if (catCtx && categories.length > 0) {
    new Chart(catCtx, {
      type: 'doughnut',
      data: {
        labels: categories.map(c => c.name),
        datasets: [{
          data: categories.map(c => c.count),
          backgroundColor: categories.map(c => c.color || accent),
          borderWidth: 0,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { position: 'right', labels: { color: textSecondary, padding: 10, usePointStyle: true, font: { size: 11 } } }
        }
      }
    })
  }
}
