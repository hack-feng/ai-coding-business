import axios from 'axios'

// 鱼情预测类
class FishForecast {
  constructor(latitude = 39.9042, longitude = 116.4074) {
    this.latitude = latitude
    this.longitude = longitude
    this.apiUrl = 'https://api.open-meteo.com/v1/forecast'
  }

  // 获取近3日历史天气数据
  async getHistoricalWeather() {
    const endDate = new Date()
    const startDate = new Date(endDate.getTime() - 3 * 24 * 60 * 60 * 1000)
    
    const params = {
      latitude: this.latitude,
      longitude: this.longitude,
      start_date: startDate.toISOString().split('T')[0],
      end_date: endDate.toISOString().split('T')[0],
      hourly: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m',
      timezone: 'Asia/Shanghai'
    }

    try {
      const response = await axios.get(`${this.apiUrl}`, { params })
      return response.data
    } catch (error) {
      console.error('获取历史天气数据失败:', error)
      throw error
    }
  }

  // 获取72小时逐时预报
  async getForecastWeather() {
    const params = {
      latitude: this.latitude,
      longitude: this.longitude,
      hourly: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m',
      forecast_days: 3,
      timezone: 'Asia/Shanghai'
    }

    try {
      const response = await axios.get(`${this.apiUrl}`, { params })
      return response.data
    } catch (error) {
      console.error('获取预报天气数据失败:', error)
      throw error
    }
  }

  // 天气代码转换为天气状况
  getWeatherCondition(code) {
    const weatherCodes = {
      0: '晴天',
      1: '晴',
      2: '多云',
      3: '阴',
      45: '雾',
      48: '雾凇',
      51: '小雨',
      53: '中雨',
      55: '大雨',
      61: '小雨',
      63: '中雨',
      65: '大雨',
      71: '小雪',
      73: '中雪',
      75: '大雪',
      80: '阵雨',
      81: '阵雨',
      82: '强阵雨',
      95: '雷暴',
      96: '雷暴伴冰雹',
      99: '强雷暴伴冰雹'
    }
    return weatherCodes[code] || '未知'
  }

  // 计算气温得分（15-25℃最佳）
  calculateTemperatureScore(temp) {
    if (temp >= 15 && temp <= 25) {
      return 20
    } else if (temp >= 10 && temp < 15 || temp > 25 && temp <= 30) {
      return 15
    } else if (temp >= 5 && temp < 10 || temp > 30 && temp <= 35) {
      return 10
    } else {
      return 5
    }
  }

  // 计算天气状况得分
  calculateWeatherScore(code) {
    const goodWeathers = [0, 1, 2]      // 晴天、晴、多云
    const moderateWeathers = [3, 51, 61] // 阴、小雨
    const badWeathers = [45, 48, 53, 55, 63, 65, 71, 73, 75, 80, 81, 82, 95, 96, 99]

    if (goodWeathers.includes(code)) {
      return 20
    } else if (moderateWeathers.includes(code)) {
      return 15
    } else if (badWeathers.includes(code)) {
      return 10
    } else {
      return 5
    }
  }

  // 计算气压得分（稳定或缓慢上升最佳）
  calculatePressureScore(pressure, previousPressure = null) {
    if (!previousPressure) return 20
    
    const pressureChange = pressure - previousPressure
    
    if (Math.abs(pressureChange) < 0.5) {
      return 20 // 气压稳定
    } else if (pressureChange > 0 && pressureChange < 1.5) {
      return 18 // 缓慢上升
    } else if (pressureChange > -1.5 && pressureChange < 0) {
      return 15 // 缓慢下降
    } else {
      return 10 // 剧烈变化
    }
  }

  // 计算降水得分
  calculatePrecipitationScore(precipitation) {
    if (precipitation === 0) {
      return 20
    } else if (precipitation > 0 && precipitation < 2) {
      return 15
    } else if (precipitation >= 2 && precipitation < 10) {
      return 10
    } else {
      return 5
    }
  }

  // 计算风向风速得分
  calculateWindScore(windSpeed, windDirection) {
    let score = 0
    
    // 风速评分（0-5级较好）
    if (windSpeed < 5.5) {
      score += 10 // 微风（1-2级）
    } else if (windSpeed < 13.9) {
      score += 8  // 和风（3-4级）
    } else if (windSpeed < 24.5) {
      score += 5  // 强风（5-6级）
    } else {
      score += 3  // 烈风及以上
    }
    
    // 风向评分（朝南或东南较好）
    if ((windDirection >= 135 && windDirection <= 225) || 
        (windDirection >= 0 && windDirection <= 45)) {
      score += 10 // 南风、东南风、东风
    } else if (windDirection >= 45 && windDirection <= 135) {
      score += 8  // 东北风、东风
    } else {
      score += 5  // 西风、北风
    }
    
    return score
  }

  // 计算综合鱼情得分
  calculateTotalScore(weatherData, isForecast = false) {
    const { hourly } = weatherData
    const scores = []
    
    for (let i = 0; i < hourly.time.length; i++) {
      const temp = hourly.temperature_2m[i]
      const weatherCode = hourly.weather_code[i]
      const pressure = hourly.pressure_msl[i]
      const precipitation = hourly.precipitation[i]
      const windSpeed = hourly.wind_speed_10m[i]
      const windDirection = hourly.wind_direction_10m[i]
      
      // 获取前一小时气压（如果有）
      const previousPressure = i > 0 ? hourly.pressure_msl[i - 1] : null
      
      // 计算各维度得分
      const tempScore = this.calculateTemperatureScore(temp)
      const weatherScore = this.calculateWeatherScore(weatherCode)
      const pressureScore = this.calculatePressureScore(pressure, previousPressure)
      const precipitationScore = this.calculatePrecipitationScore(precipitation)
      const windScore = this.calculateWindScore(windSpeed, windDirection)
      
      const totalScore = tempScore + weatherScore + pressureScore + precipitationScore + windScore
      
      scores.push({
        time: hourly.time[i],
        temperature: temp,
        weather: this.getWeatherCondition(weatherCode),
        pressure: pressure,
        precipitation: precipitation,
        windSpeed: windSpeed,
        windDirection: windDirection,
        tempScore,
        weatherScore,
        pressureScore,
        precipitationScore,
        windScore,
        totalScore,
        level: this.getForecastLevel(totalScore)
      })
    }
    
    return scores
  }

  // 获取鱼情等级
  getForecastLevel(score) {
    if (score >= 90) return '极佳'
    if (score >= 80) return '优秀'
    if (score >= 70) return '良好'
    if (score >= 60) return '一般'
    if (score >= 50) return '较差'
    return '很差'
  }

  // 获取未来72小时最佳钓鱼时间
  getBestTimes(forecastScores) {
    return forecastScores
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 5)
  }
}

export default FishForecast