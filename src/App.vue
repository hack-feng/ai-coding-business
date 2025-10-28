<template>
  <div class="fish-forecast-app">
    <h1 class="app-title">🐟 鱼情预测系统</h1>
    
    <!-- 位置设置 -->
    <div class="location-section">
      <h2>位置设置</h2>
      <div class="location-inputs">
        <div class="input-group">
          <label>纬度:</label>
          <input v-model.number="latitude" type="number" step="0.0001" placeholder="39.9042">
        </div>
        <div class="input-group">
          <label>经度:</label>
          <input v-model.number="longitude" type="number" step="0.0001" placeholder="116.4074">
        </div>
      </div>
      <button @click="fetchWeatherData" :disabled="loading" class="fetch-btn">
        {{ loading ? '数据获取中...' : '获取天气与鱼情预测' }}
      </button>
    </div>

    <!-- 加载提示 -->
    <div v-if="loading" class="loading">
      <div class="spinner"></div>
      <p>正在获取天气数据并计算鱼情...</p>
    </div>

    <!-- 鱼情概览 -->
    <div v-if="forecastScores.length > 0" class="overview-section">
      <h2>📊 鱼情概览</h2>
      <div class="overview-cards">
        <div class="card">
          <div class="card-title">当前鱼情</div>
          <div class="card-value" :class="getLevelClass(currentForecast.level)">
            {{ currentForecast.level }}
          </div>
          <div class="card-score">得分: {{ currentForecast.totalScore }}/100</div>
        </div>
        <div class="card">
          <div class="card-title">今日最佳时间</div>
          <div class="card-value">
            {{ bestTimesToday.length > 0 ? formatTime(bestTimesToday[0].time) : '暂无数据' }}
          </div>
          <div class="card-score">得分: {{ bestTimesToday.length > 0 ? bestTimesToday[0].totalScore : 0 }}/100</div>
        </div>
        <div class="card">
          <div class="card-title">未来72小时最佳</div>
          <div class="card-value">
            {{ bestTimes72h.length > 0 ? formatTime(bestTimes72h[0].time) : '暂无数据' }}
          </div>
          <div class="card-score">得分: {{ bestTimes72h.length > 0 ? bestTimes72h[0].totalScore : 0 }}/100</div>
        </div>
      </div>
    </div>

    <!-- 详细预测数据 -->
    <div v-if="forecastScores.length > 0" class="details-section">
      <h2>📅 72小时逐时预测</h2>
      <div class="forecast-table-container">
        <table class="forecast-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>气温(℃)</th>
              <th>天气</th>
              <th>气压(hPa)</th>
              <th>降水(mm)</th>
              <th>风速(m/s)</th>
              <th>风向(°)</th>
              <th>总分</th>
              <th>等级</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in forecastScores" :key="index" :class="getLevelClass(item.level)">
              <td>{{ formatTime(item.time) }}</td>
              <td>{{ item.temperature.toFixed(1) }}</td>
              <td>{{ item.weather }}</td>
              <td>{{ item.pressure.toFixed(1) }}</td>
              <td>{{ item.precipitation.toFixed(1) }}</td>
              <td>{{ item.windSpeed.toFixed(1) }}</td>
              <td>{{ item.windDirection }}</td>
              <td>{{ item.totalScore }}</td>
              <td>{{ item.level }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 最佳钓鱼时间推荐 -->
    <div v-if="bestTimes72h.length > 0" class="best-times-section">
      <h2>🌟 最佳钓鱼时间推荐</h2>
      <div class="best-times-list">
        <div v-for="(time, index) in bestTimes72h" :key="index" class="best-time-item">
          <div class="time-rank">{{ index + 1 }}</div>
          <div class="time-info">
            <div class="time-text">{{ formatTime(time.time) }}</div>
            <div class="time-weather">{{ time.weather }} | {{ time.temperature.toFixed(1) }}℃</div>
          </div>
          <div class="time-score" :class="getLevelClass(time.level)">
            {{ time.totalScore }}分
          </div>
        </div>
      </div>
    </div>

    <!-- 算法说明 -->
    <div class="algorithm-info">
      <h2>🔍 鱼情预测算法说明</h2>
      <div class="algorithm-details">
        <p>鱼情预测基于以下5个维度，每个维度20分，满分100分：</p>
        <ul>
          <li><strong>气温(20分)</strong>：15-25℃最佳，适宜鱼类活动觅食</li>
          <li><strong>天气(20分)</strong>：晴天、多云最佳，雨天、雷暴较差</li>
          <li><strong>气压(20分)</strong>：气压稳定或缓慢上升最佳</li>
          <li><strong>降水(20分)</strong>：无降水最佳，小雨次之</li>
          <li><strong>风向风速(20分)</strong>：微风(0-5级)、南风/东南风最佳</li>
        </ul>
        <p>鱼情等级划分：</p>
        <div class="level-guide">
          <span class="level excellent">极佳(90-100分)</span>
          <span class="level good">优秀(80-89分)</span>
          <span class="level moderate">良好(70-79分)</span>
          <span class="level fair">一般(60-69分)</span>
          <span class="level poor">较差(50-59分)</span>
          <span class="level very-poor">很差(50分以下)</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import FishForecast from './utils/fishForecast.js'

const latitude = ref(39.9042)
const longitude = ref(116.4074)
const loading = ref(false)
const historicalData = ref(null)
const forecastData = ref(null)
const forecastScores = ref([])

const fishForecast = new FishForecast(latitude.value, longitude.value)

const currentForecast = computed(() => {
  if (forecastScores.value.length > 0) {
    return forecastScores.value[0]
  }
  return { level: '暂无数据', totalScore: 0 }
})

const bestTimes72h = computed(() => {
  if (forecastScores.value.length > 0) {
    return forecastScores.value
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 5)
  }
  return []
})

const bestTimesToday = computed(() => {
  if (forecastScores.value.length > 0) {
    const today = new Date().toISOString().split('T')[0]
    return forecastScores.value
      .filter(item => item.time.startsWith(today))
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 3)
  }
  return []
})

const fetchWeatherData = async () => {
  try {
    loading.value = true
    
    // 更新经纬度
    fishForecast.latitude = latitude.value
    fishForecast.longitude = longitude.value
    
    // 获取天气数据
    // const historical = await fishForecast.getHistoricalWeather()
    const forecast = await fishForecast.getForecastWeather()
    
    // historicalData.value = historical
    forecastData.value = forecast
    
    // 计算鱼情得分
    forecastScores.value = fishForecast.calculateTotalScore(forecast, true)
    
  } catch (error) {
    alert('数据获取失败，请检查网络或经纬度设置')
    console.error('Error:', error)
  } finally {
    loading.value = false
  }
}

const formatTime = (timeStr) => {
  const date = new Date(timeStr)
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${month}/${day} ${hours}:${minutes}`
}

const getLevelClass = (level) => {
  const levelMap = {
    '极佳': 'excellent',
    '优秀': 'good',
    '良好': 'moderate',
    '一般': 'fair',
    '较差': 'poor',
    '很差': 'very-poor'
  }
  return levelMap[level] || ''
}
</script>

<style scoped>
.fish-forecast-app {
  max-width: 1200px;
  margin: 0 auto;
}

.app-title {
  text-align: center;
  color: #333;
  margin-bottom: 30px;
  font-size: 2.5rem;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
}

.location-section {
  background: #f8f9fa;
  padding: 25px;
  border-radius: 12px;
  margin-bottom: 30px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.location-section h2 {
  color: #495057;
  margin-bottom: 20px;
  font-size: 1.3rem;
}

.location-inputs {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.input-group label {
  font-weight: 600;
  color: #555;
}

.input-group input {
  padding: 10px 15px;
  border: 2px solid #ddd;
  border-radius: 8px;
  font-size: 1rem;
  width: 200px;
  transition: border-color 0.3s;
}

.input-group input:focus {
  outline: none;
  border-color: #667eea;
}

.fetch-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  padding: 12px 30px;
  border-radius: 8px;
  font-size: 1.1rem;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.fetch-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
}

.fetch-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.loading {
  text-align: center;
  padding: 40px;
  background: #f8f9fa;
  border-radius: 12px;
  margin-bottom: 30px;
}

.spinner {
  width: 50px;
  height: 50px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #667eea;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 20px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.overview-section {
  margin-bottom: 30px;
}

.overview-section h2 {
  color: #333;
  margin-bottom: 20px;
  font-size: 1.3rem;
}

.overview-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
}

.card {
  background: white;
  padding: 25px;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  text-align: center;
  transition: transform 0.3s, box-shadow 0.3s;
}

.card:hover {
  transform: translateY(-5px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
}

.card-title {
  color: #666;
  font-size: 0.95rem;
  margin-bottom: 10px;
  font-weight: 600;
}

.card-value {
  font-size: 1.8rem;
  font-weight: bold;
  margin-bottom: 8px;
  padding: 10px;
  border-radius: 8px;
}

.card-score {
  color: #888;
  font-size: 0.9rem;
}

.details-section {
  margin-bottom: 30px;
}

.details-section h2 {
  color: #333;
  margin-bottom: 20px;
  font-size: 1.3rem;
}

.forecast-table-container {
  overflow-x: auto;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.forecast-table {
  width: 100%;
  border-collapse: collapse;
}

.forecast-table th {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 15px;
  text-align: left;
  font-weight: 600;
  white-space: nowrap;
}

.forecast-table td {
  padding: 12px 15px;
  border-bottom: 1px solid #eee;
  white-space: nowrap;
}

.forecast-table tr:hover {
  background: #f8f9fa;
}

.best-times-section {
  margin-bottom: 30px;
}

.best-times-section h2 {
  color: #333;
  margin-bottom: 20px;
  font-size: 1.3rem;
}

.best-times-list {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.best-time-item {
  display: flex;
  align-items: center;
  background: white;
  padding: 20px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: transform 0.3s, box-shadow 0.3s;
}

.best-time-item:hover {
  transform: translateX(5px);
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
}

.time-rank {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 1.2rem;
  margin-right: 20px;
  flex-shrink: 0;
}

.time-info {
  flex: 1;
}

.time-text {
  font-size: 1.1rem;
  font-weight: 600;
  color: #333;
  margin-bottom: 5px;
}

.time-weather {
  font-size: 0.9rem;
  color: #666;
}

.time-score {
  font-size: 1.3rem;
  font-weight: bold;
  padding: 8px 16px;
  border-radius: 20px;
}

.algorithm-info {
  background: #f8f9fa;
  padding: 25px;
  border-radius: 12px;
  margin-bottom: 30px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.algorithm-info h2 {
  color: #495057;
  margin-bottom: 20px;
  font-size: 1.3rem;
}

.algorithm-details p {
  color: #555;
  margin-bottom: 15px;
  line-height: 1.6;
}

.algorithm-details ul {
  margin-left: 25px;
  margin-bottom: 20px;
}

.algorithm-details li {
  color: #555;
  margin-bottom: 8px;
  line-height: 1.6;
}

.level-guide {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 15px;
}

.level {
  padding: 8px 16px;
  border-radius: 20px;
  font-size: 0.9rem;
  font-weight: 600;
  color: white;
}

.excellent {
  background: #28a745;
}

.good {
  background: #17a2b8;
}

.moderate {
  background: #ffc107;
}

.fair {
  background: #fd7e14;
}

.poor {
  background: #dc3545;
}

.very-poor {
  background: #6c757d;
}

@media (max-width: 768px) {
  .location-inputs {
    flex-direction: column;
  }
  
  .input-group input {
    width: 100%;
  }
  
  .overview-cards {
    grid-template-columns: 1fr;
  }
  
  .forecast-table {
    font-size: 0.85rem;
  }
  
  .forecast-table th,
  .forecast-table td {
    padding: 8px 10px;
  }
}
</style>