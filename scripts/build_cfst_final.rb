#!/usr/bin/env ruby

require "csv"
require "yaml"

base_path, candidates_path, review_path, output_path, final_manifest_path = ARGV
abort "usage: build_cfst_final.rb BASE CANDIDATES REVIEW OUTPUT FINAL_MANIFEST" unless final_manifest_path

config = YAML.load_file(base_path)
candidate_rows = CSV.read(candidates_path, headers: true).map(&:to_h)
review_rows = CSV.read(review_path, headers: true).map(&:to_h)

stable_names = review_rows.group_by { |row| row.fetch("name") }.select do |_name, rows|
  rows.size == 5 && rows.all? do |row|
    row["error"].to_s.empty? && !row["delay_ms"].to_s.empty?
  end
end.keys

stable = candidate_rows.select { |row| stable_names.include?(row.fetch("name")) }
                       .sort_by { |row| row.fetch("stage1_latency_ms").to_f }
abort "no stable candidates" if stable.empty?

cloudflare_group = config.fetch("proxy-groups").find { |group| group["name"] == "☁️ Cloudflare" }
abort "Cloudflare group missing" unless cloudflare_group
old_names = cloudflare_group.fetch("proxies")

template = config.fetch("proxies").find do |proxy|
  old_names.include?(proxy["name"]) && proxy["type"] == "vless" && proxy["network"] == "ws"
end
abort "Cloudflare VLESS template missing" unless template

config["proxies"].reject! { |proxy| old_names.include?(proxy["name"]) }

final_rows = stable.each_with_index.map do |candidate, index|
  proxy = Marshal.load(Marshal.dump(template))
  latency = candidate.fetch("stage1_latency_ms").to_f.round(2)
  name = format("HKG5X-443-%02d %s %.2fms", index + 1, candidate.fetch("ip"), latency)
  proxy["name"] = name
  proxy["server"] = candidate.fetch("ip")
  proxy["port"] = candidate.fetch("port").to_i
  config.fetch("proxies") << proxy
  candidate.merge("final_name" => name)
end

cloudflare_group["proxies"] = final_rows.map { |row| row.fetch("final_name") }
File.write(output_path, YAML.dump(config))

CSV.open(final_manifest_path, "w") do |csv|
  csv << %w[name ip port stage1_latency_ms]
  final_rows.each do |row|
    csv << [row.fetch("final_name"), row.fetch("ip"), row.fetch("port"), row.fetch("stage1_latency_ms")]
  end
end

warn "final_stable_nodes=#{final_rows.size}"
