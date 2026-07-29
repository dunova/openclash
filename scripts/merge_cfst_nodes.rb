#!/usr/bin/env ruby

require "yaml"

base_path, additions_path, output_path = ARGV
abort "usage: merge_cfst_nodes.rb BASE ADDITIONS OUTPUT" unless output_path

base = YAML.load_file(base_path)
additions = YAML.load_file(additions_path)

base_group = base.fetch("proxy-groups").find { |group| group["name"] == "☁️ Cloudflare" }
additions_group = additions.fetch("proxy-groups").find { |group| group["name"] == "☁️ Cloudflare" }
abort "Cloudflare group missing" unless base_group && additions_group

addition_names = additions_group.fetch("proxies")
addition_proxies = additions.fetch("proxies").select { |proxy| addition_names.include?(proxy["name"]) }
abort "addition definitions mismatch" unless addition_proxies.size == addition_names.size

existing_names = base.fetch("proxies").map { |proxy| proxy["name"] }
addition_proxies.each do |proxy|
  base.fetch("proxies") << proxy unless existing_names.include?(proxy["name"])
end
base_group["proxies"] = (base_group.fetch("proxies") + addition_names).uniq

File.write(output_path, YAML.dump(base))
warn "cloudflare_nodes=#{base_group["proxies"].size}"
