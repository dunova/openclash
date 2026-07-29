#!/usr/bin/env ruby

require "csv"
require "json"
require "net/http"
require "thread"
require "uri"

manifest_path, output_path, rounds_text, workers_text = ARGV
abort "usage: retest_cfst_candidates.rb MANIFEST OUTPUT [ROUNDS] [WORKERS]" unless output_path

api_base = ENV.fetch("OPENCLASH_API_BASE")
api_secret = ENV.fetch("OPENCLASH_API_SECRET")
rounds = Integer(rounds_text || "5")
workers = Integer(workers_text || "10")
candidates = CSV.read(manifest_path, headers: true).map(&:to_h)
results = []
mutex = Mutex.new

rounds.times do |round_index|
  queue = Queue.new
  candidates.each { |candidate| queue << candidate }

  threads = workers.times.map do
    Thread.new do
      loop do
        candidate = queue.pop(true) rescue nil
        break unless candidate

        # This value is a URL path segment, so spaces must be %20 rather than
        # the form-encoding "+" produced by encode_www_form_component.
        encoded_name = URI.encode_www_form_component(candidate.fetch("name")).gsub("+", "%20")
        query = URI.encode_www_form(
          "timeout" => "5000",
          "url" => "https://www.gstatic.com/generate_204"
        )
        uri = URI.parse("#{api_base}/proxies/#{encoded_name}/delay?#{query}")
        delay = nil
        error = nil
        begin
          request = Net::HTTP::Get.new(uri)
          request["Authorization"] = "Bearer #{api_secret}"
          http = Net::HTTP.new(uri.host, uri.port, nil)
          http.open_timeout = 3
          http.read_timeout = 8
          response = http.request(request)
          body = JSON.parse(response.body) rescue {}
          delay = body["delay"] if response.is_a?(Net::HTTPSuccess)
          error = "HTTP #{response.code}" unless delay
        rescue StandardError => exception
          error = exception.class.name
        end

        mutex.synchronize do
          results << candidate.merge(
            "round" => round_index + 1,
            "delay_ms" => delay,
            "error" => error
          )
        end
      end
    end
  end
  threads.each(&:join)

  completed = results.count { |result| result["round"] == round_index + 1 }
  passed = results.count do |result|
    result["round"] == round_index + 1 && result["delay_ms"] && result["delay_ms"].to_i <= 150
  end
  warn "round=#{round_index + 1} completed=#{completed} within_150ms=#{passed}"
  sleep 2 if round_index + 1 < rounds
end

CSV.open(output_path, "w") do |csv|
  csv << %w[name ip port stage1_latency_ms round delay_ms error]
  results.sort_by { |result| [result["name"], result["round"]] }.each do |result|
    csv << result.values_at("name", "ip", "port", "stage1_latency_ms", "round", "delay_ms", "error")
  end
end
