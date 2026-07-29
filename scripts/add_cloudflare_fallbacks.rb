#!/usr/bin/env ruby

require "yaml"

input_path, output_path = ARGV
abort "usage: add_cloudflare_fallbacks.rb INPUT OUTPUT" unless output_path

config = YAML.load_file(input_path)
groups = config.fetch("proxy-groups").each_with_object({}) { |group, memo| memo[group["name"]] = group }

orders = {
  "⚡ 极速" => ["🏝 台湾", "☁️ Cloudflare"],
  "🤖 智能" => ["🇺🇸 美国", "🏝 台湾", "☁️ Cloudflare"],
  "🔎 Google" => ["🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"],
  "𝕏 X" => ["🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"],
  "📱 媒体" => ["🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"],
  "📈 美股交易" => ["🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"],
  "🪙 币圈交易" => ["🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"],
  "🎬 影音" => ["☁️ Cloudflare", "🏝 台湾"],
  "🧪 测速" => ["🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"],
  "🐙 GitHub" => ["🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"],
  "🌍 全球" => ["DIRECT", "🏝 台湾", "🇺🇸 美国", "☁️ Cloudflare"]
}

orders.each do |name, proxies|
  abort "missing group: #{name}" unless groups[name]
  groups[name]["proxies"] = proxies
end

polymarket = groups.fetch("🎯 Polymarket")
polymarket["proxies"] = ["☁️ Cloudflare"]

File.write(output_path, YAML.dump(config))
warn "cloudflare_fallback_groups=#{orders.size + 1}"
