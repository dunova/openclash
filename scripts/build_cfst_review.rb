#!/usr/bin/env ruby

require "csv"
require "yaml"

base_path, results_dir, output_path, manifest_path, limit_text = ARGV
abort "usage: build_cfst_review.rb BASE RESULTS_DIR OUTPUT MANIFEST [LIMIT]" unless manifest_path

limit = Integer(limit_text || "20")
config = YAML.load_file(base_path)
template = config.fetch("proxies").find do |proxy|
  proxy["type"] == "vless" && proxy["servername"] == "et.550110.xyz" && proxy["network"] == "ws"
end
abort "VLESS template not found" unless template

candidates = []
Dir[File.join(results_dir, "stage1_*.csv")].sort.each do |path|
  port = File.basename(path)[/stage1_(\d+)\.csv/, 1].to_i
  rows = CSV.read(path, headers: true)
  rows.sort_by { |row| row["平均延迟"].to_f }.first(limit).each_with_index do |row, index|
    ip = row["IP 地址"]
    next if ip.nil? || ip.empty?

    candidates << {
      "name" => format("CFTEST-P%d-%02d-%s", port, index + 1, ip),
      "ip" => ip,
      "port" => port,
      "stage1_latency_ms" => row["平均延迟"].to_f
    }
  end
end

abort "no candidates" if candidates.empty?

candidates.each do |candidate|
  proxy = Marshal.load(Marshal.dump(template))
  proxy["name"] = candidate["name"]
  proxy["server"] = candidate["ip"]
  proxy["port"] = candidate["port"]
  config.fetch("proxies") << proxy
end

config.fetch("proxy-groups") << {
  "name" => "🧪 CFST复核",
  "type" => "select",
  "proxies" => candidates.map { |candidate| candidate["name"] }
}

File.write(output_path, YAML.dump(config))
CSV.open(manifest_path, "w") do |csv|
  csv << %w[name ip port stage1_latency_ms]
  candidates.each { |candidate| csv << candidate.values_at("name", "ip", "port", "stage1_latency_ms") }
end

warn "review_candidates=#{candidates.size}"
