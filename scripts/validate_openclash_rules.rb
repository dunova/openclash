#!/usr/bin/env ruby
require "yaml"
require "set"

path = ARGV[0]
if path.nil? || path.empty?
  warn "用法: ruby validate_openclash_rules.rb <config.yaml>"
  exit 2
end

begin
  config = YAML.load_file(path)
rescue => e
  warn "YAML 解析失败: #{e.message}"
  exit 1
end

rules = Array(config["rules"])
group_defs = Array(config["proxy-groups"])
proxy_defs = Array(config["proxies"])
groups = group_defs.map { |g| g["name"] }.compact
proxies = proxy_defs.map { |p| p["name"] }.compact
known_targets = Set.new(groups + proxies + %w[DIRECT REJECT GLOBAL])
provider_defs = config["proxy-providers"] || {}

required_rule_sets = {
  "GitHub 主站" => [
    /DOMAIN-SUFFIX,github\.com,/,
    /GEOSITE,github,/
  ],
  "GitHub 资源" => [
    /DOMAIN-SUFFIX,githubusercontent\.com,/
  ],
  "AI 服务" => [
    /DOMAIN-SUFFIX,openai\.com,/,
    /DOMAIN-SUFFIX,claude\.ai,/,
    /DOMAIN-SUFFIX,grok\.com,/,
    /DOMAIN-SUFFIX,x\.ai,/,
    /GEOSITE,openai,/
  ],
  "国内 AI 直连" => [
    /DOMAIN-SUFFIX,deepseek\.com,DIRECT/,
    /DOMAIN-SUFFIX,kimi\.com,DIRECT/,
    /DOMAIN-SUFFIX,moonshot\.cn,DIRECT/,
    /DOMAIN-SUFFIX,doubao\.com,DIRECT/,
    /DOMAIN-SUFFIX,tongyi\.com,DIRECT/,
    /DOMAIN-SUFFIX,qwen\.ai,DIRECT/,
    /DOMAIN-SUFFIX,zhipuai\.cn,DIRECT/,
    /DOMAIN-SUFFIX,bigmodel\.cn,DIRECT/,
    /DOMAIN-SUFFIX,chatglm\.cn,DIRECT/,
    /DOMAIN-SUFFIX,baichuan-ai\.com,DIRECT/,
    /DOMAIN-SUFFIX,minimax\.chat,DIRECT/,
    /DOMAIN-SUFFIX,stepfun\.com,DIRECT/,
    /DOMAIN-SUFFIX,01\.ai,DIRECT/,
    /DOMAIN-SUFFIX,metaso\.cn,DIRECT/,
    /DOMAIN,yuanbao\.tencent\.com,DIRECT/
  ],
  "币圈交易主站" => [
    /DOMAIN-SUFFIX,binance\.com,.*币圈交易/,
    /DOMAIN-SUFFIX,okx\.com,.*币圈交易/,
    /DOMAIN-SUFFIX,bybit\.com,.*币圈交易/
  ],
  "美股交易 MetaQuotes 原始 IP" => [
    /IP-CIDR,36\.255\.76\.0\/24,.*美股交易/
  ],
  "TradingView 登录链路 Cloudflare" => [
    /DOMAIN,challenges\.cloudflare\.com,.*美股交易/,
    /DOMAIN-SUFFIX,cloudflareinsights\.com,.*美股交易/,
    /DOMAIN-SUFFIX,nel\.cloudflare\.com,.*美股交易/
  ],
  "TradingView 登录链路 Google 验证" => [
    /DOMAIN,www\.google\.com,.*Google/,
    /DOMAIN,www\.gstatic\.com,.*Google/,
    /DOMAIN,ssl\.gstatic\.com,.*Google/,
    /DOMAIN-SUFFIX,recaptcha\.net,.*美股交易/
  ],
  "TradingView Widget" => [
    /DOMAIN-SUFFIX,tradingview-widget\.com,.*美股交易/
  ],
  "Webshare 美国住宅后台" => [
    /DOMAIN-SUFFIX,webshare\.io,.*美国/
  ],
  "Telegram 原始 IP" => [
    /IP-CIDR,149\.154\.160\.0\/20,.*媒体/,
    /IP-CIDR,91\.108\.4\.0\/22,.*媒体/
  ],
  "X 独立路由" => [
    /DOMAIN-SUFFIX,x\.com,.*𝕏 X/,
    /DOMAIN-SUFFIX,twitter\.com,.*𝕏 X/,
    /DOMAIN-SUFFIX,t\.co,.*𝕏 X/,
    /DOMAIN-SUFFIX,twimg\.com,.*𝕏 X/
  ]
}

required_proxies = %w[
  TW01-GCP-Reality
  TW01-GCP-AnyTLS
  TW01-GCP-Reality-美国住宅
  TW01-GCP-AnyTLS-美国住宅
  Cloudflare优选-美国住宅
  海豚湾优选-美国住宅
]

required_groups = [
  "🏝 台湾",
  "🇺🇸 美国",
  "☁️ Cloudflare",
  "🐬 海豚湾",
  "𝕏 X",
  "🤖 智能",
  "🐙 GitHub"
]

expected_defaults = {
  "⚡ 极速" => "🏝 台湾",
  "🤖 智能" => "🇺🇸 美国",
  "🔎 Google" => "🏝 台湾",
  "𝕏 X" => "🏝 台湾",
  "📱 媒体" => "🏝 台湾",
  "📈 美股交易" => "🏝 台湾",
  "🪙 币圈交易" => "🏝 台湾",
  "🎬 影音" => "☁️ Cloudflare",
  "🧪 测速" => "🏝 台湾",
  "🐙 GitHub" => "🏝 台湾",
  "🌍 全球" => "DIRECT",
  "🏝 台湾" => "TW01-GCP-AnyTLS",
  "🇺🇸 美国" => "海豚湾优选-美国住宅"
}

expected_group_types = {
  "🏝 台湾" => "fallback",
  "🇺🇸 美国" => "select",
  "🐬 海豚湾" => "url-test",
  "☁️ Cloudflare" => "url-test"
}

expected_group_proxies = {
  "🇺🇸 美国" => ["海豚湾优选-美国住宅", "Cloudflare优选-美国住宅", "TW01-GCP-Reality-美国住宅", "TW01-GCP-AnyTLS-美国住宅"]
}

expected_group_contains = {
  "☁️ Cloudflare" => ["VM-HK-优选-01 91.193.59.152 130ms"]
}

def extract_target(rule)
  parts = rule.split(",").map(&:strip)
  return nil if parts.length < 3

  trailing_options = Set.new(%w[no-resolve])
  trailing = parts[-1]
  trailing_options.include?(trailing) ? parts[-2] : trailing
end

def canonical_proxy_name(name)
  name == "🇹🇼 台湾" ? "🏝 台湾" : name
end

errors = []
group_by_name = group_defs.to_h { |group| [group["name"], group] }

cloudflare_group = group_by_name["☁️ Cloudflare"]
if cloudflare_group
  cloudflare_names = Array(cloudflare_group["proxies"])
  unless cloudflare_names.any? { |name| name.start_with?("VM-HK-优选-") }
    errors << "☁️ Cloudflare 缺少当前 VM-HK 优选节点: #{cloudflare_names.inspect}"
  end
else
  errors << "缺少 ☁️ Cloudflare 分组"
end

cf_residential = proxy_defs.find { |proxy| proxy["name"] == "Cloudflare优选-美国住宅" }
if cf_residential
  errors << "Cloudflare优选-美国住宅 类型必须为 http" unless cf_residential["type"] == "http"
  errors << "Cloudflare优选-美国住宅 必须以整个 ☁️ Cloudflare 组为前置" unless cf_residential["dialer-proxy"] == "☁️ Cloudflare"
else
  errors << "缺少 Cloudflare优选-美国住宅"
end

hitun_residential = proxy_defs.find { |proxy| proxy["name"] == "海豚湾优选-美国住宅" }
if hitun_residential
  errors << "海豚湾优选-美国住宅 类型必须为 http" unless hitun_residential["type"] == "http"
  errors << "海豚湾优选-美国住宅 必须以整个 🐬 海豚湾组为前置" unless hitun_residential["dialer-proxy"] == "🐬 海豚湾"
else
  errors << "缺少 海豚湾优选-美国住宅"
end

required_rule_sets.each do |name, patterns|
  patterns.each do |pattern|
    next if rules.any? { |rule| rule.match?(pattern) }
    errors << "缺少关键规则 [#{name}]: #{pattern.source}"
  end
end

required_proxies.each do |proxy_name|
  next if proxies.include?(proxy_name)
  errors << "缺少关键节点: #{proxy_name}"
end

required_groups.each do |group_name|
  next if groups.include?(group_name)
  errors << "缺少关键分组: #{group_name}"
end

hitun_provider = provider_defs["海豚湾订阅"]
if hitun_provider
  hitun_url = hitun_provider["url"].to_s
  unless hitun_url.include?("clash0811-main.rss-node.com")
    errors << "海豚湾订阅地址异常: #{hitun_url.inspect}"
  end
else
  errors << "缺少海豚湾订阅 provider"
end

hitun_group = Array(config["proxy-groups"]).find { |group| group["name"] == "🐬 海豚湾" }
if hitun_group
  unless Array(hitun_group["use"]).include?("海豚湾订阅")
    errors << "🐬 海豚湾 分组未引用海豚湾订阅"
  end
end

Array(config["proxies"]).each do |proxy|
  name = proxy["name"].to_s
  if name.start_with?("US02-GCP-") && proxy["type"].to_s == "hysteria2"
    errors << "US02 不应再保留 HY2 节点: #{name}"
  end
  if name.include?("HK01-GCP") || proxy["server"].to_s.include?("hk01.880199.xyz")
    errors << "HK01 已删除，不应再保留节点: #{name}"
  end
end

hk_group = group_by_name["🇭🇰 香港"]
if hk_group
  unless Array(hk_group["use"]).include?("海豚湾订阅")
    errors << "🇭🇰 香港 应改用海豚湾订阅自动选择"
  end
  unless hk_group["filter"].to_s.include?("Large 香港")
    errors << "🇭🇰 香港 过滤器应限制为 Large 香港"
  end
end

country_groups = Array(config["proxy-groups"]).select do |group|
  ["🇭🇰 香港", "🏝 台湾", "🇺🇸 美国"].include?(group["name"])
end

country_groups.each do |group|
  Array(group["proxies"]).each do |proxy_name|
    if proxy_name.include?("Hysteria2")
      errors << "#{group["name"]} 自动组不应使用 HY2: #{proxy_name}"
    end
  end
end

expected_defaults.each do |group_name, expected_first|
  group = group_by_name[group_name]
  next unless group
  actual_first = canonical_proxy_name(Array(group["proxies"]).first)
  if actual_first != expected_first
    errors << "#{group_name} 默认项错误: #{actual_first.inspect} != #{expected_first.inspect}"
  end
end

expected_group_types.each do |group_name, expected_type|
  group = group_by_name[group_name]
  next unless group
  actual_type = group["type"].to_s
  if actual_type != expected_type
    errors << "#{group_name} 类型错误: #{actual_type.inspect} != #{expected_type.inspect}"
  end
end

expected_group_proxies.each do |group_name, expected_proxies|
  group = group_by_name[group_name]
  next unless group
  actual_proxies = Array(group["proxies"]).map { |proxy_name| canonical_proxy_name(proxy_name) }
  next if group_name == "🎬 影音" && actual_proxies.first == expected_proxies.first && actual_proxies.to_set == expected_proxies.to_set
  if actual_proxies != expected_proxies
    errors << "#{group_name} 精简项错误: #{actual_proxies.inspect} != #{expected_proxies.inspect}"
  end
end

expected_group_contains.each do |group_name, expected_proxies|
  group = group_by_name[group_name]
  next unless group
  actual_proxies = Array(group["proxies"])
  missing = expected_proxies - actual_proxies
  next if missing.empty?
  errors << "#{group_name} 缺少新增 CF 优选项: #{missing.inspect}"
end

rules.each do |rule|
  target = extract_target(rule)
  next if target.nil?
  next if known_targets.include?(target)
  next if target.start_with?("RULE-SET")
  errors << "规则目标不存在: #{rule}"
end

rules.each do |rule|
  next unless rule.match?(/DOMAIN-SUFFIX,(x\.com|twitter\.com|t\.co|twimg\.com),/)
  target = extract_target(rule)
  errors << "X 相关域名不应再走媒体组: #{rule}" if target == "📱 媒体"
end

if errors.empty?
  puts "PASS #{path}"
  puts "rules=#{rules.size} groups=#{groups.size} proxies=#{proxies.size}"
  exit 0
end

warn "FAIL #{path}"
errors.each { |error| warn "- #{error}" }
exit 1
