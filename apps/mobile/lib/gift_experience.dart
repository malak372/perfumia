import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'api.dart';

const _wine = Color(0xFF8F3E4D);
const _paper = Color(0xFFFCF9F7);

Map<String, dynamic> _asMap(dynamic value) => value is Map ? Map<String, dynamic>.from(value) : {};
String _display(dynamic value) => value == null || '$value'.trim().isEmpty ? '—' : '$value';

/// Guest-accessible tracking, using the same public endpoint as the website.
class GiftTrackingPage extends StatefulWidget {
  const GiftTrackingPage({super.key});
  @override
  State<GiftTrackingPage> createState() => _GiftTrackingPageState();
}

class _GiftTrackingPageState extends State<GiftTrackingPage> {
  final input = TextEditingController();
  Map<String, dynamic>? order;
  String? error;
  bool loading = false;

  String _token(String value) {
    final text = value.trim();
    final uri = Uri.tryParse(text);
    if (uri != null && uri.pathSegments.contains('track')) {
      final i = uri.pathSegments.indexOf('track');
      if (i + 1 < uri.pathSegments.length) return uri.pathSegments[i + 1];
    }
    return uri?.queryParameters['trackingToken'] ?? text;
  }

  Future<void> search() async {
    final token = _token(input.text);
    if (token.isEmpty) { setState(() => error = 'Enter your tracking token or link.'); return; }
    setState(() { loading = true; error = null; order = null; });
    try {
      final response = await PerfumiaApi.instance.request('GET', '/track/${Uri.encodeComponent(token)}');
      if (mounted) setState(() => order = _asMap(response));
    } catch (e) {
      if (mounted) setState(() => error = apiError(e));
    } finally { if (mounted) setState(() => loading = false); }
  }

  @override
  void dispose() { input.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: _paper,
    appBar: AppBar(title: const Text('Track your gift')),
    body: ListView(padding: const EdgeInsets.all(22), children: [
      const Icon(Icons.local_shipping_outlined, color: _wine, size: 46),
      const SizedBox(height: 14),
      const Text('Every moment matters', style: TextStyle(fontSize: 25, fontWeight: FontWeight.bold)),
      const SizedBox(height: 9),
      const Text('Paste the private tracking token or link from your confirmation. Guest orders are welcome.'),
      const SizedBox(height: 24),
      TextField(controller: input, decoration: const InputDecoration(labelText: 'Tracking token or secure link', border: OutlineInputBorder()), onSubmitted: (_) => search()),
      const SizedBox(height: 12),
      FilledButton.icon(onPressed: loading ? null : search, icon: const Icon(Icons.search), label: Text(loading ? 'Checking…' : 'Track order')),
      if (loading) const Padding(padding: EdgeInsets.all(18), child: Center(child: CircularProgressIndicator())),
      if (error != null) Padding(padding: const EdgeInsets.only(top: 16), child: Text(error!, style: const TextStyle(color: _wine))),
      if (order != null) Card(color: Colors.white, margin: const EdgeInsets.only(top: 22), child: Padding(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('Your gift', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
        const Divider(),
        _detail('Order', order!['orderNumber']),
        _detail('Status', _display(order!['status']).replaceAll('_', ' ')),
        if (order!['unitPrice'] != null) _detail('Price', order!['unitPrice']),
        if (order!['createdAt'] != null) _detail('Created', order!['createdAt']),
        if (order!['recipientName'] != null) _detail('For', order!['recipientName']),
        if (_asMap(order!['perfume'])['name'] != null) _detail('Fragrance', _asMap(order!['perfume'])['name']),
        if (_asMap(order!['hardware'])['status'] != null) _detail('Preparation', _display(_asMap(order!['hardware'])['status']).replaceAll('_', ' ')),
        if (_asMap(order!['giftMessage'])['type'] != null) _detail('Message type', _asMap(order!['giftMessage'])['type']),
        if (_asMap(order!['giftMessage'])['voiceReady'] == true) _detail('Voice message', 'Uploaded'),
        if (_asMap(order!['giftMessage'])['qrAssociated'] == true) _detail('QR gift', 'Connected'),
        if ('${_asMap(order!['giftMessage'])['qrUrl'] ?? ''}'.isNotEmpty)
          SelectableText('Gift URL: ${_asMap(order!['giftMessage'])['qrUrl']}'),
      ]))),
    ]),
  );
}

Widget _detail(String label, dynamic value) => Padding(padding: const EdgeInsets.symmetric(vertical: 10), child: Row(children: [
  Expanded(child: Text(label, style: const TextStyle(color: Colors.black54))),
  Expanded(child: Text(_display(value), textAlign: TextAlign.end, style: const TextStyle(fontWeight: FontWeight.w600))),
]));

/// Reads live gift content only; no sample messages or hard-coded recipients.
class GiftRevealPage extends StatefulWidget {
  const GiftRevealPage({super.key});
  @override
  State<GiftRevealPage> createState() => _GiftRevealPageState();
}

class _GiftRevealPageState extends State<GiftRevealPage> {
  final input = TextEditingController();
  Map<String, dynamic>? gift;
  bool loading = false;
  bool opened = false;
  String? error;

  String _token(String raw) {
    final text = raw.trim();
    final uri = Uri.tryParse(text);
    if (uri != null && uri.pathSegments.contains('gift')) {
      final index = uri.pathSegments.indexOf('gift');
      if (index + 1 < uri.pathSegments.length) return uri.pathSegments[index + 1];
    }
    return text;
  }

  Future<void> load() async {
    final token = _token(input.text);
    if (token.isEmpty) { setState(() => error = 'Enter your gift QR link or token.'); return; }
    setState(() { loading = true; error = null; gift = null; opened = false; });
    try {
      final response = await PerfumiaApi.instance.request('GET', '/gift/${Uri.encodeComponent(token)}');
      if (mounted) setState(() => gift = _asMap(response));
    } catch (e) {
      if (mounted) setState(() => error = apiError(e));
    } finally { if (mounted) setState(() => loading = false); }
  }

  @override
  void dispose() { input.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: _paper,
    appBar: AppBar(title: const Text('Open your gift')),
    body: ListView(padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 28), children: [
      const Center(child: Icon(Icons.card_giftcard_rounded, color: _wine, size: 75)),
      const SizedBox(height: 18),
      const Center(child: Text('A little note from PERFUMIA', textAlign: TextAlign.center, style: TextStyle(fontSize: 23, fontWeight: FontWeight.bold))),
      const SizedBox(height: 22),
      TextField(controller: input, decoration: const InputDecoration(labelText: 'Gift QR link or token', border: OutlineInputBorder()), onSubmitted: (_) => load()),
      const SizedBox(height: 12),
      FilledButton(onPressed: loading ? null : load, child: Text(loading ? 'Preparing…' : 'Find my gift')),
      if (loading) const Padding(padding: EdgeInsets.all(22), child: Center(child: CircularProgressIndicator())),
      if (error != null) Padding(padding: const EdgeInsets.only(top: 14), child: Text(error!, style: const TextStyle(color: _wine))),
      if (gift != null && !opened) Padding(padding: const EdgeInsets.only(top: 28), child: FilledButton.icon(
        onPressed: () => setState(() => opened = true), icon: const Icon(Icons.favorite_border), label: const Text('Open your gift'))),
      if (gift != null && opened) Card(color: Colors.white, margin: const EdgeInsets.only(top: 22), child: Padding(padding: const EdgeInsets.all(28), child: Column(children: [
        const Text('A SPECIAL MESSAGE FOR', style: TextStyle(color: _wine, letterSpacing: 2)),
        const SizedBox(height: 10),
        Text(_display(gift!['recipientName'] ?? 'You'), style: const TextStyle(fontSize: 27, fontWeight: FontWeight.bold)),
        const Padding(padding: EdgeInsets.all(20), child: Icon(Icons.favorite, color: _wine)),
        if ('${gift!['messageText'] ?? ''}'.trim().isNotEmpty) SelectableText('${gift!['messageText']}', textAlign: TextAlign.center, style: const TextStyle(fontSize: 19, height: 1.6)),
        if ('${gift!['audioUrl'] ?? ''}'.trim().isNotEmpty) ...[
          const SizedBox(height: 20),
          const Text('Your gift contains a voice message.'),
          TextButton.icon(onPressed: () async {
            await Clipboard.setData(ClipboardData(text: '${gift!['audioUrl']}'));
            if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Voice message link copied. Open it in your browser to listen.')));
          }, icon: const Icon(Icons.copy), label: const Text('Copy voice message link')),
        ],
        if ('${gift!['messageText'] ?? ''}'.trim().isEmpty && '${gift!['audioUrl'] ?? ''}'.trim().isEmpty) const Text('A thoughtful surprise, made especially for you. ♡'),
      ]))),
    ]),
  );
}
