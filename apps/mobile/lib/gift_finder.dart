import 'package:flutter/material.dart';
import 'api.dart';

const _wine = Color(0xFF8F3E4D);
const _paper = Color(0xFFFFFAF8);

class GiftFinderPage extends StatefulWidget {
  const GiftFinderPage({super.key, this.initialRecipientName = '', this.initialBudget = ''});
  final String initialRecipientName;
  final String initialBudget;
  @override
  State<GiftFinderPage> createState() => _GiftFinderPageState();
}

class _GiftFinderPageState extends State<GiftFinderPage> {
  final recipient = TextEditingController();
  final age = TextEditingController();
  final budget = TextEditingController();
  final extraDetails = TextEditingController();
  final Set<String> selectedNotes = {};
  final Set<String> selectedFamilies = {};
  List<String> noteOptions = [];
  List<String> familyOptions = [];
  bool loadingCatalog = true;
  final dislikes = TextEditingController();
  final email = TextEditingController();
  final phone = TextEditingController();
  final message = TextEditingController();
  String? occasion, personality, style;
  String taste = 'discover';

  @override
  void initState() {
    super.initState();
    recipient.text = widget.initialRecipientName;
    budget.text = widget.initialBudget;
    loadCatalog();
  }

  Future<void> loadCatalog() async {
    try {
      final perfumes = await PerfumiaApi.instance.perfumes();
      final families = <String>{};
      final counts = <String, int>{};
      for (final raw in perfumes) {
        if (raw is! Map) continue;
        final perfume = Map<String, dynamic>.from(raw);
        if (perfume['active'] == false || perfume['inStock'] == false) continue;
        final family = perfume['fragranceFamily']?.toString().trim() ?? '';
        if (family.isNotEmpty) families.add(family);
        final notes = perfume['notes'];
        if (notes is List) {
          for (final rawNote in notes) {
            final note = rawNote.toString().trim();
            if (note.isNotEmpty) counts[note] = (counts[note] ?? 0) + 1;
          }
        }
      }
      final orderedNotes = counts.keys.toList()
        ..sort((a, b) {
          final byCount = counts[b]!.compareTo(counts[a]!);
          return byCount != 0 ? byCount : a.compareTo(b);
        });
      if (!mounted) return;
      setState(() {
        familyOptions = families.take(12).toList();
        noteOptions = orderedNotes.take(18).toList();
        loadingCatalog = false;
      });
    } catch (_) {
      if (mounted) setState(() => loadingCatalog = false);
    }
  }
  String messageType = 'TEXT';
  int step = 0;
  bool busy = false;
  String? error;
  Map<String, dynamic>? recommendation;
  Map<String, dynamic>? selected;
  Map<String, dynamic>? order;
  @override
  void dispose() {
    for (final item in [recipient, age, budget, extraDetails, dislikes, email, phone, message]) {
      item.dispose();
    }
    super.dispose();
  }

  Widget field(String title, TextEditingController controller, {TextInputType? keyboard, int lines = 1}) =>
    Padding(padding: const EdgeInsets.only(bottom: 14), child: TextField(
      controller: controller, maxLines: lines, keyboardType: keyboard,
      decoration: InputDecoration(labelText: title, border: OutlineInputBorder(borderRadius: BorderRadius.circular(14))),
    ));

  Widget choice(String title, List<String> options, String? selectedValue, ValueChanged<String> choose) =>
    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(padding: const EdgeInsets.only(bottom: 9, top: 10), child: Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
      Wrap(spacing: 8, runSpacing: 7, children: options.map((option) => ChoiceChip(
        label: Text(option), selected: selectedValue == option, onSelected: (_) => setState(() => choose(option)),
      )).toList()), const SizedBox(height: 12),
    ]);

  Widget multiChoice(String title, List<String> options, Set<String> selected) =>
    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(padding: const EdgeInsets.only(bottom: 9, top: 10), child: Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
      if (loadingCatalog) const Padding(padding: EdgeInsets.all(12), child: CircularProgressIndicator())
      else if (options.isEmpty) const Text('Options will appear when perfumes are available in the catalog.')
      else Wrap(spacing: 8, runSpacing: 7, children: options.map((option) => FilterChip(
        label: Text(option), selected: selected.contains(option), onSelected: (chosen) => setState(() {
          if (chosen) { if (selected.length < 20) selected.add(option); }
          else { selected.remove(option); }
        }),
      )).toList()),
      const SizedBox(height: 14),
    ]);

  void warning(String text) => setState(() => error = text);

  Future<void> recommend() async {
    final b = double.tryParse(budget.text.trim());
    final a = age.text.trim().isEmpty ? null : int.tryParse(age.text.trim());
    if (recipient.text.trim().isEmpty || b == null || b < 1) {
      warning('Enter a recipient name and a valid budget.'); return;
    }
    if (age.text.trim().isNotEmpty && (a == null || a < 1 || a > 120)) {
      warning('Age must be between 1 and 120.'); return;
    }
    setState(() { busy = true; error = null; });
    try {
      final description = [
        if (occasion != null) 'Gift occasion: $occasion.',
        if (taste == 'discover') 'The buyer does not know the recipient fragrance preferences; do not assume fragrance tastes.',
        if (taste == 'discover' && personality != null) 'Personality: $personality.',
        if (taste == 'discover' && style != null) 'Personal style: $style.',
        if (taste == 'know' && dislikes.text.trim().isNotEmpty) 'Recipient dislikes these scents: ${dislikes.text.trim()}.',
        if (taste == 'know' && extraDetails.text.trim().isNotEmpty) 'Other known details: ${extraDetails.text.trim()}.',
      ].join(' ');
      final res = await PerfumiaApi.instance.recommend({
        'recipientName': recipient.text.trim(),
        'budget': b,
        if (a != null) 'age': a,
        if (description.isNotEmpty) 'description': description.substring(0, description.length > 500 ? 500 : description.length),
        'preferredNotes': taste == 'know' ? selectedNotes.take(20).toList() : <String>[],
        'fragrancePreferences': taste == 'know' ? selectedFamilies.take(20).toList() : <String>[],
      });
      final results = res['recommendations'];
      if (!mounted) return;
      setState(() {
        recommendation = res;
        selected = results is List && results.isNotEmpty && results.first is Map
            ? Map<String, dynamic>.from(results.first as Map) : null;
        step = 2;
      });
    } catch (e) { if (mounted) warning(apiError(e)); }
    finally { if (mounted) setState(() => busy = false); }
  }

  Future<void> createOrder() async {
    final r = recommendation;
    final p = selected?['perfume'];
    if (r == null || p is! Map) { warning('Select a recommended perfume first.'); return; }
    final signedIn = await PerfumiaApi.instance.signedIn;
    if (!signedIn && email.text.trim().isEmpty) { warning('Please enter your email for a guest order.'); return; }
    if (messageType == 'TEXT' && message.text.trim().isEmpty) { warning('Write your message or select No message.'); return; }
    setState(() { busy = true; error = null; });
    try {
      final payload = <String, dynamic>{
        'preferenceId': r['preferenceId'],
        'recommendationRunId': r['recommendationRunId'],
        'selectedPerfumeId': p['id'],
        'source': 'MOBILE',
        if (email.text.trim().isNotEmpty) 'contactEmail': email.text.trim(),
        if (phone.text.trim().isNotEmpty) 'contactPhone': phone.text.trim(),
        'giftMessageType': messageType,
        if (messageType == 'TEXT') 'messageText': message.text.trim(),
      };
      final response = await PerfumiaApi.instance.createGiftOrder(payload, guestToken: r['guestToken']?.toString());
      if (!mounted) return;
      setState(() { order = Map<String, dynamic>.from(response); step = 4; });
    } catch (e) { if (mounted) warning(apiError(e)); }
    finally { if (mounted) setState(() => busy = false); }
  }

  Widget results() {
    final items = recommendation?['recommendations'];
    if (items is! List || items.isEmpty) return const Text('No matching perfumes were available. Try a different budget.');
    return Column(children: items.whereType<Map>().map((raw) {
      final item = Map<String, dynamic>.from(raw);
      final perfume = item['perfume'];
      final map = perfume is Map ? Map<String, dynamic>.from(perfume) : <String, dynamic>{};
      final chosen = selected?['perfume'] is Map && (selected!['perfume'] as Map)['id'] == map['id'];
      return Card(child: InkWell(onTap: () => setState(() => selected = item),
        borderRadius: BorderRadius.circular(18), child: Padding(padding: const EdgeInsets.all(16), child: Row(children: [
          Icon(chosen ? Icons.radio_button_checked : Icons.radio_button_unchecked, color: _wine),
          const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${map['name'] ?? 'Perfume'}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
            if (map['price'] != null) Text('Price: ${map['price']}'),
            if (item['reason'] != null) Text('${item['reason']}', style: const TextStyle(fontSize: 12)),
          ])),
        ]))));
    }).toList());
  }

  @override
  Widget build(BuildContext context) {
    const headings = ['The person & the moment', 'Their fragrance personality', 'Your perfume matches', 'Your personal touch', 'Your gift journey begins'];
    return Scaffold(backgroundColor: _paper, appBar: AppBar(backgroundColor: _paper, title: const Text('PERFUMIA · GIFT FINDER', style: TextStyle(color: _wine, fontSize: 16))),
      body: SafeArea(child: ListView(padding: const EdgeInsets.fromLTRB(22, 14, 22, 35), children: [
        Text('STEP ${step + 1} / 5', style: const TextStyle(color: _wine, fontWeight: FontWeight.bold, letterSpacing: 1.6)),
        const SizedBox(height: 9), LinearProgressIndicator(value: (step + 1) / 5, color: _wine, backgroundColor: const Color(0xFFEFDCDD)),
        const SizedBox(height: 20), Text(headings[step], style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700)),
        const SizedBox(height: 22),
        if (step == 0) ...[
          field('Recipient name', recipient), field('Age (optional)', age, keyboard: TextInputType.number),
          field('Maximum perfume price', budget, keyboard: TextInputType.number),
          const Padding(
            padding: EdgeInsets.only(bottom: 14),
            child: Text(
              'This is the maximum amount you want to spend. Perfumes priced at or below this amount can be recommended.',
              style: TextStyle(fontSize: 12, color: Color(0xFF766A70)),
            ),
          ),
          choice('Occasion', ['Birthday', 'Anniversary', 'Thank you', 'Just because'], occasion, (v) => occasion = v),
        ],
        if (step == 1) ...[
          choice('Do you know their scent preferences?', ['discover', 'know'], taste, (v) => taste = v),
          if (taste == 'discover') ...[
            choice('Their personality (optional)', ['calm', 'confident', 'elegant', 'cheerful'], personality, (v) => personality = v),
            choice('Their style (optional)', ['classic', 'minimal', 'modern', 'expressive'], style, (v) => style = v),
          ] else ...[
            multiChoice('Fragrance families in our collection', familyOptions, selectedFamilies),
            multiChoice('Notes from available fragrances', noteOptions, selectedNotes),
            field('Any scents they dislike? (optional)', dislikes, lines: 2),
            field('Anything else you know? (optional)', extraDetails, lines: 2),
          ],
        ],
        if (step == 2) ...[
          const Text('Up to three suggestions from in-stock PERFUMIA perfumes within your maximum budget. Preferences guide matching; they are not guaranteed strict exclusions.'),
          const SizedBox(height: 12), results(),
        ],
        if (step == 3) ...[
          field('Contact email (required for guests)', email, keyboard: TextInputType.emailAddress),
          field('Contact phone (optional)', phone, keyboard: TextInputType.phone),
          choice('Gift message', ['TEXT', 'NONE'], messageType, (v) => messageType = v),
          if (messageType == 'TEXT') field('A special message', message, lines: 4),
          const Text('The order will be created when you tap Place order. Payment is handled separately.', style: TextStyle(fontSize: 12)),
        ],
        if (step == 4) ...[
          const Icon(Icons.check_circle_outline, size: 55, color: _wine),
          const SizedBox(height: 12), const Text('Your order was submitted!', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
          if (order?['id'] != null) SelectableText('Order reference: ${order!['id']}'),
          const SizedBox(height: 10), const Text('Keep your reference for tracking. This is not a payment confirmation.'),
        ],
        if (error != null) Padding(padding: const EdgeInsets.symmetric(vertical: 15), child: Text(error!, style: const TextStyle(color: Colors.red))),
        const SizedBox(height: 20),
        if (step != 4) FilledButton(onPressed: busy ? null : () {
          if (step == 0) {
            final amount = double.tryParse(budget.text.trim());
            if (recipient.text.trim().isEmpty || amount == null || amount < 1) { warning('Enter the recipient name and valid budget.'); return; }
            setState(() { error = null; step = 1; });
          } else if (step == 1) { recommend(); }
          else if (step == 2) { if (selected != null) setState(() { error = null; step = 3; }); }
          else if (step == 3) { createOrder(); }
        }, child: Padding(padding: const EdgeInsets.all(12), child: Text(busy ? 'Please wait...' : ['Continue', 'Find their perfume', 'Choose this perfume', 'Place order'][step]))),
        if (step > 0 && step < 4) TextButton(onPressed: busy ? null : () => setState(() { error = null; step--; }), child: const Text('Back')),
        if (step == 4) FilledButton(onPressed: () => Navigator.pop(context), child: const Text('Done')),
      ])));
  }
}
