import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'api.dart';
import 'workspace.dart';
import 'gift_experience.dart';
import 'gift_finder.dart';
import 'account_security.dart';

const rose = Color(0xFFB96061);
const blush = Color(0xFFEBCBC6);
const softBlush = Color(0xFFF8EAE6);
const cream = Color(0xFFFFFAF8);
const sand = Color(0xFFF6EDE8);
const ink = Color(0xFF332128);

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Clear tokens left by older builds; new sessions live in memory only.
  await PerfumiaApi.instance.clearLegacySavedSession();
  runApp(const PerfumiaApp());
}

class PerfumiaApp extends StatefulWidget {
  const PerfumiaApp({super.key});

  @override
  State<PerfumiaApp> createState() => _PerfumiaAppState();
}

class _PerfumiaAppState extends State<PerfumiaApp> {
  bool dark = false;
  bool arabic = false;

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      dark = prefs.getBool('dark') ?? false;
      arabic = false;
    });
  }

  Future<void> changeSettings({bool? theme, bool? lang}) async {
    setState(() {
      dark = theme ?? dark;
      arabic = false;
    });
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('dark', dark);
    await prefs.remove('arabic');
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'PERFUMIA',
      debugShowCheckedModeBanner: false,
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      theme: _theme(Brightness.light),
      darkTheme: _theme(Brightness.dark),
      home: Directionality(
        textDirection: arabic ? TextDirection.rtl : TextDirection.ltr,
        child: MainShell(dark: dark, arabic: arabic, onSettings: changeSettings),
      ),
    );
  }
}

ThemeData _theme(Brightness brightness) {
  final isDark = brightness == Brightness.dark;
  final base = ThemeData(
    useMaterial3: true,
    brightness: brightness,
    scaffoldBackgroundColor: isDark ? const Color(0xFF251C20) : cream,
    colorScheme: ColorScheme.fromSeed(seedColor: rose, brightness: brightness),
  );
  return base.copyWith(
    textTheme: GoogleFonts.dmSansTextTheme(base.textTheme),
    cardTheme: CardThemeData(
      elevation: 0,
      color: isDark ? const Color(0xFF38272E) : Colors.white,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: isDark ? Colors.white10 : Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      hintStyle: TextStyle(color: isDark ? Colors.white54 : Colors.black38),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: BorderSide.none,
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: BorderSide(color: rose.withValues(alpha: .12)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: rose, width: 1.2),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: const Color(0xFF8F3E4D),
        foregroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
      ),
    ),
  );
}

class MainShell extends StatefulWidget {
  const MainShell({
    super.key,
    required this.dark,
    required this.arabic,
    required this.onSettings,
  });

  final bool dark;
  final bool arabic;
  final Future<void> Function({bool? theme, bool? lang}) onSettings;

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int tab = 0;

  @override
  Widget build(BuildContext context) {
    const labels = ['Home', 'Explore', 'Discover', 'Profile'];
    const icons = [
      Icons.home_rounded,
      Icons.grid_view_rounded,
      Icons.auto_awesome_rounded,
      Icons.person_rounded,
    ];
    const outlines = [
      Icons.home_outlined,
      Icons.grid_view_outlined,
      Icons.auto_awesome_outlined,
      Icons.person_outline_rounded,
    ];
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: IndexedStack(
          index: tab,
          children: [
            HomePage(
              onExplore: () => setState(() => tab = 1),
              onDiscover: () => setState(() => tab = 2),
              onProfile: () => setState(() => tab = 3),
            ),
            const CollectionPage(),
            const DiscoverPage(),
            ProfilePage(
              dark: widget.dark,
              arabic: widget.arabic,
              onSettings: widget.onSettings,
            ),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        child: Container(
          padding: const EdgeInsets.fromLTRB(10, 6, 10, 4),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF332329) : const Color(0xFFFFF7F3),
            border: Border(top: BorderSide(color: const Color(0xFFEAD9D5))),
          ),
          child: Row(
            children: List.generate(4, (i) {
              final active = tab == i;
              return Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(18),
                  onTap: () => setState(() => tab = i),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        AnimatedContainer(
                          duration: const Duration(milliseconds: 230),
                          width: 46,
                          height: 30,
                          decoration: BoxDecoration(
                            color: active ? blush.withValues(alpha: .78) : Colors.transparent,
                            borderRadius: BorderRadius.circular(17),
                          ),
                          child: Icon(
                            active ? icons[i] : outlines[i],
                            size: 22,
                            color: active
                                ? const Color(0xFF8F3E4D)
                                : (isDark ? Colors.white70 : const Color(0xFF887579)),
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          labels[i],
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                            color: active
                                ? (isDark ? blush : ink)
                                : (isDark ? Colors.white70 : const Color(0xFF887579)),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }
}

class BrandHeader extends StatelessWidget {
  const BrandHeader(this.subtitle, {super.key});

  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(22, 16, 22, 14),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'PERFUMIA',
                  style: GoogleFonts.playfairDisplay(
                    fontSize: 25,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.1,
                    height: 1.05,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  subtitle,
                  style: const TextStyle(
                    color: rose,
                    fontSize: 9,
                    fontWeight: FontWeight.w600,
                    letterSpacing: 2.2,
                  ),
                ),
              ],
            ),
          ),
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              border: Border.all(color: rose.withValues(alpha: .25)),
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.spa_outlined, color: rose, size: 23),
          ),
        ],
      ),
    );
  }
}

class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.onExplore, required this.onDiscover, required this.onProfile});
  final VoidCallback onExplore;
  final VoidCallback onDiscover;
  final VoidCallback onProfile;
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  late Future<List<dynamic>> perfumesFuture;
  @override
  void initState() {
    super.initState();
    perfumesFuture = PerfumiaApi.instance.perfumes();
  }
  void retry() => setState(() => perfumesFuture = PerfumiaApi.instance.perfumes());

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final titleColor = isDark ? Colors.white : ink;
    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.only(bottom: 28),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(22, 13, 22, 13),
          child: Row(children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('PERFUMIA', style: GoogleFonts.playfairDisplay(
                fontSize: 25, fontWeight: FontWeight.w700, letterSpacing: 1.5,
                height: 1.05, color: titleColor)),
              const SizedBox(height: 5),
              const Text('THE ART OF PERFUME', style: TextStyle(
                fontSize: 9, letterSpacing: 2.1, color: rose, fontWeight: FontWeight.w700)),
            ])),
            Material(
              color: isDark ? const Color(0xFF443036) : Colors.white,
              shape: const CircleBorder(),
              child: IconButton(
                tooltip: 'My account', onPressed: widget.onProfile,
                icon: const Icon(Icons.person_outline_rounded, color: rose, size: 22)),
            ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Container(
            height: 222,
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              color: const Color(0xFFF4DCD4),
              borderRadius: BorderRadius.circular(26),
            ),
            child: Stack(children: [
              Positioned.fill(child: Image.asset(
                'assets/images/floral.webp',
                fit: BoxFit.cover,
                alignment: const Alignment(0.65, 0.25),
                errorBuilder: (_, __, ___) => const ColoredBox(color: Color(0xFFF4DCD4)),
              )),
              const Positioned.fill(child: DecoratedBox(
                decoration: BoxDecoration(gradient: LinearGradient(
                  begin: Alignment.centerLeft, end: Alignment.centerRight,
                  colors: [Color(0xFFFFF1EC), Color(0xFFF4DCD4), Color(0xEEF4DCD4), Color(0x44F4DCD4)],
                  stops: [0, .38, .62, 1],
                )),
              )),
              Positioned(left: 19, top: 19, right: 92, bottom: 17,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('YOUR SIGNATURE SCENT', style: TextStyle(
                    color: Color(0xFFB46C62), fontSize: 9, letterSpacing: 1.55, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 9),
                  Text('A scent as\nunique as you.', style: GoogleFonts.playfairDisplay(
                    fontSize: 29, height: 1.04, fontWeight: FontWeight.w700, color: ink)),
                  const SizedBox(height: 7),
                  const Text('A little luxury, made personal.', style: TextStyle(
                    color: Color(0xFF79676C), fontSize: 10.5)),
                  const Spacer(),
                  SizedBox(height: 39, child: FilledButton.icon(
                    onPressed: widget.onDiscover,
                    style: FilledButton.styleFrom(
                      backgroundColor: ink, shape: const StadiumBorder(),
                      padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 0)),
                    iconAlignment: IconAlignment.end,
                    icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                    label: const Text('Discover yours', style: TextStyle(fontSize: 11.5,
                      fontWeight: FontWeight.w700)),
                  )),
                ]),
              ),
              Positioned(top: 15, right: 15,
                child: Container(width: 29, height: 29,
                  decoration: const BoxDecoration(color: Color(0xECFFFFFF), shape: BoxShape.circle),
                  child: const Icon(Icons.auto_awesome_rounded, color: rose, size: 16))),
            ]),
          ),
        ),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(children: [
            Expanded(child: _HomeShortcut(icon: Icons.auto_awesome_rounded,
              title: 'Find my scent', subtitle: 'Personalized for you', onTap: widget.onDiscover)),
            const SizedBox(width: 9),
            Expanded(child: _HomeShortcut(icon: Icons.local_florist_outlined,
              title: 'Explore', subtitle: 'Shop the collection', onTap: widget.onExplore)),
          ]),
        ),
        const SizedBox(height: 20),
        Padding(
          padding: const EdgeInsets.fromLTRB(21, 0, 15, 10),
          child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('CURATED FOR YOU', style: TextStyle(
                color: rose, fontSize: 9, letterSpacing: 1.7, fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text('The fragrance edit', style: GoogleFonts.playfairDisplay(
                fontSize: 24, height: 1.15, color: titleColor, fontWeight: FontWeight.w600)),
            ])),
            TextButton(onPressed: widget.onExplore,
              child: const Row(mainAxisSize: MainAxisSize.min, children: [
                Text('View all', style: TextStyle(fontSize: 11)),
                SizedBox(width: 3), Icon(Icons.arrow_forward_rounded, size: 15),
              ])),
          ]),
        ),
        FutureBuilder<List<dynamic>>(
          future: perfumesFuture,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const SizedBox(height: 150,
                child: Center(child: CircularProgressIndicator(color: rose)));
            }
            if (snapshot.hasError) {
              return _QuietCollectionState(message: 'Perfumes could not load right now.',
                button: 'Retry', onTap: retry);
            }
            final perfumes = (snapshot.data ?? [])
                .whereType<Map>()
                .map((item) => Map<String, dynamic>.from(item))
                .take(8).toList();
            if (perfumes.isEmpty) {
              return _QuietCollectionState(message: 'Our collection is being prepared.',
                button: 'Explore', onTap: widget.onExplore);
            }
            return SizedBox(height: 207, child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 15),
              physics: const BouncingScrollPhysics(),
              scrollDirection: Axis.horizontal,
              itemCount: perfumes.length,
              itemBuilder: (context, index) => SizedBox(width: 158,
                child: PerfumeCard(item: perfumes[index])),
            ));
          },
        ),
        const SizedBox(height: 18),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Material(
            color: isDark ? const Color(0xFF443036) : const Color(0xFFF6EDE8),
            borderRadius: BorderRadius.circular(20),
            child: InkWell(borderRadius: BorderRadius.circular(20),
              onTap: widget.onProfile,
              child: Padding(padding: const EdgeInsets.all(16),
                child: Row(children: [
                  const Icon(Icons.favorite_border_rounded, color: rose),
                  const SizedBox(width: 12),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Your PERFUMIA story', style: GoogleFonts.playfairDisplay(
                      fontSize: 18, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 3),
                    const Text('Your account, preferences and more', style: TextStyle(fontSize: 11)),
                  ])),
                  const Icon(Icons.arrow_forward_rounded, color: rose, size: 19),
                ])),
            ),
          ),
        ),
      ],
    );
  }
}

class _HomeShortcut extends StatelessWidget {
  const _HomeShortcut({required this.icon, required this.title,
    required this.subtitle, required this.onTap});
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Material(
      color: dark ? const Color(0xFF443036) : const Color(0xFFF6EDE8),
      borderRadius: BorderRadius.circular(19),
      child: InkWell(
        onTap: onTap, borderRadius: BorderRadius.circular(19),
        child: Padding(padding: const EdgeInsets.fromLTRB(11, 12, 8, 12),
          child: Row(children: [
            Container(width: 39, height: 42,
              decoration: BoxDecoration(color: blush.withValues(alpha: .55),
                borderRadius: BorderRadius.circular(13)),
              child: Icon(icon, size: 19, color: const Color(0xFF8F3E4D))),
            const SizedBox(width: 8),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
                maxLines: 1, overflow: TextOverflow.ellipsis),
              const SizedBox(height: 3),
              Text(subtitle, style: const TextStyle(fontSize: 9.2, color: rose),
                maxLines: 1, overflow: TextOverflow.ellipsis),
            ])),
          ])),
      ),
    );
  }
}

class _QuietCollectionState extends StatelessWidget {
  const _QuietCollectionState({
    required this.message,
    required this.button,
    required this.onTap,
  });

  final String message;
  final String button;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 18),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        decoration: BoxDecoration(
          color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF443036) : const Color(0xFFFFF1EC),
          borderRadius: BorderRadius.circular(17),
          border: Border.all(color: rose.withValues(alpha: .14)),
        ),
        child: Row(
          children: [
            const Icon(Icons.spa_outlined, color: rose, size: 23),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                message,
                style: const TextStyle(fontSize: 11.5, height: 1.35),
              ),
            ),
            const SizedBox(width: 5),
            TextButton(onPressed: onTap, child: Text(button, style: const TextStyle(fontSize: 11))),
          ],
        ),
      ),
    );
  }
}

class PerfumeCard extends StatelessWidget {
  const PerfumeCard({super.key, required this.item});

  final Map<String, dynamic> item;

  @override
  Widget build(BuildContext context) {
    final imageUrl = (item['imageUrl'] ?? '').toString();
    return Card(
      margin: const EdgeInsets.all(5),
      color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF493238) : const Color(0xFFFFFCFA),
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Container(
                width: double.infinity,
                decoration: BoxDecoration(
                  color: blush.withValues(alpha: .35),
                  borderRadius: BorderRadius.circular(14),
                ),
                clipBehavior: Clip.antiAlias,
                child: imageUrl.startsWith('http')
                    ? CachedNetworkImage(
                        imageUrl: imageUrl,
                        fit: BoxFit.contain,
                        errorWidget: (context, url, error) => const Icon(Icons.spa_outlined, color: rose),
                      )
                    : const Icon(Icons.spa_outlined, size: 44, color: rose),
              ),
            ),
            const SizedBox(height: 10),
            Text(
              '${item['name'] ?? 'Perfume'}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 2),
            Text(
              '${item['brand'] ?? ''}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12, color: Color(0xFF79676C)),
            ),
            const SizedBox(height: 4),
            Text(
              '\$${item['price'] ?? '—'}',
              style: const TextStyle(color: rose, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}

class CollectionPage extends StatefulWidget {
  const CollectionPage({super.key});

  @override
  State<CollectionPage> createState() => _CollectionPageState();
}

class _CollectionPageState extends State<CollectionPage> {
  late Future<List<dynamic>> future;
  String search = '';

  @override
  void initState() {
    super.initState();
    future = PerfumiaApi.instance.perfumes();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        const BrandHeader('THE COLLECTION'),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: TextField(
            onChanged: (value) => setState(() => search = value),
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search),
              hintText: 'Search perfumes or brands',
            ),
          ),
        ),
        const SizedBox(height: 6),
        Expanded(
          child: FutureBuilder<List<dynamic>>(
            future: future,
            builder: (context, snapshot) {
              if (snapshot.hasError) return Center(child: Text(apiError(snapshot.error!)));
              if (!snapshot.hasData) return const Center(child: CircularProgressIndicator(color: rose));
              final items = snapshot.data!
                  .whereType<Map>()
                  .map((item) => Map<String, dynamic>.from(item))
                  .where((item) => '${item['name']} ${item['brand']}'.toLowerCase().contains(search.toLowerCase()))
                  .toList();
              if (items.isEmpty) return const Center(child: Text('No matching perfumes'));
              return GridView.builder(
                padding: const EdgeInsets.all(14),
                itemCount: items.length,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  childAspectRatio: .70,
                ),
                itemBuilder: (context, index) => GestureDetector(
                  onTap: () => showModalBottomSheet(
                    context: context,
                    showDragHandle: true,
                    builder: (context) => Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${items[index]['name']}', style: GoogleFonts.playfairDisplay(fontSize: 28)),
                          const SizedBox(height: 4),
                          Text('${items[index]['brand'] ?? ''}'),
                          const SizedBox(height: 14),
                          Text('${items[index]['shortDescription'] ?? ''}'),
                          const SizedBox(height: 12),
                          Text('\$${items[index]['price'] ?? '—'}'),
                        ],
                      ),
                    ),
                  ),
                  child: PerfumeCard(item: items[index]),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class DiscoverPage extends StatefulWidget {
  const DiscoverPage({super.key});

  @override
  State<DiscoverPage> createState() => _DiscoverPageState();
}

class _DiscoverPageState extends State<DiscoverPage> {
  final name = TextEditingController();
  final budget = TextEditingController(text: '100');
  String? gender;
  bool loading = false;
  String? message;
  Map<String, dynamic>? result;

  @override
  void dispose() {
    name.dispose();
    budget.dispose();
    super.dispose();
  }

  Future<void> recommend() async {
    final amount = double.tryParse(budget.text);
    if (name.text.trim().isEmpty || amount == null || amount <= 0) {
      setState(() => message = 'Enter the recipient name and a valid budget.');
      return;
    }
    setState(() {
      loading = true;
      message = null;
      result = null;
    });
    try {
      final response = await PerfumiaApi.instance.recommend({
        'recipientName': name.text.trim(),
        'budget': amount,
        if (gender != null) 'recipientGender': gender,
      });
      if (mounted) setState(() => result = response);
    } catch (error) {
      if (mounted) setState(() => message = apiError(error));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.symmetric(horizontal: 22),
      children: [
        const BrandHeader('SCENT PERSONALITY'),
        Text('Find a special scent', style: GoogleFonts.playfairDisplay(fontSize: 30)),
        const SizedBox(height: 12),
        const Text('Tell us about the recipient and discover PERFUMIA recommendations.'),
        const SizedBox(height: 16),
        FilledButton.icon(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const GiftFinderPage())), icon: const Icon(Icons.card_giftcard), label: const Text('Open complete Gift Finder')),

        const SizedBox(height: 10),
        OutlinedButton.icon(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const GiftTrackingPage())), icon: const Icon(Icons.local_shipping_outlined), label: const Text('Track a gift')),
        OutlinedButton.icon(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const GiftRevealPage())), icon: const Icon(Icons.qr_code), label: const Text('Open a QR gift')),
        const SizedBox(height: 22),
        TextField(controller: name, decoration: const InputDecoration(labelText: 'Recipient name')),
        const SizedBox(height: 15),
        TextField(
          controller: budget,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(labelText: 'Budget', prefixText: '\$ '),
        ),
        const SizedBox(height: 15),
        Wrap(
          spacing: 7,
          children: ['FEMALE', 'MALE', 'OTHER', 'PREFER_NOT_TO_SAY']
              .map(
                (value) => ChoiceChip(
                  label: Text(value.replaceAll('_', ' ')),
                  selected: gender == value,
                  onSelected: (selected) => setState(() => gender = selected ? value : null),
                ),
              )
              .toList(),
        ),
        const SizedBox(height: 25),
        FilledButton(
          onPressed: loading ? null : recommend,
          child: Text(loading ? 'Finding...' : 'Find my perfume ✨'),
        ),
        if (message != null) Padding(padding: const EdgeInsets.all(12), child: Text(message!)),
        if (result != null) ...[
          const SizedBox(height: 20),
          Text('Your matches', style: GoogleFonts.playfairDisplay(fontSize: 24)),
          ...((result!['recommendations'] as List?) ?? []).map((item) {
            final data = Map<String, dynamic>.from(item as Map);
            final perfume = data['perfume'];
            return Card(
              child: ListTile(
                title: Text(perfume is Map ? '${perfume['name']}' : 'Perfume'),
                subtitle: Text('${data['reason'] ?? ''}'),
              ),
            );
          }),
        ],
        const SizedBox(height: 24),
      ],
    );
  }
}

class ProfilePage extends StatefulWidget {
  const ProfilePage({
    super.key,
    required this.dark,
    required this.arabic,
    required this.onSettings,
  });

  final bool dark;
  final bool arabic;
  final Future<void> Function({bool? theme, bool? lang}) onSettings;

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  bool signedIn = false;
  bool loadingProfile = false;
  bool emailNotifications = true;
  bool orderUpdates = true;
  Map<String, dynamic>? profile;

  @override
  void initState() {
    super.initState();
    refresh();
  }

  Future<void> refresh() async {
    final active = await PerfumiaApi.instance.signedIn;
    if (!mounted) return;
    setState(() {
      signedIn = active;
      loadingProfile = active;
    });
    if (active) {
      try {
        final data = await PerfumiaApi.instance.profile();
        if (!mounted) return;
        setState(() {
          profile = data;
          loadingProfile = false;
        });
      } catch (error) {
        // Network failures must not erase a valid saved login.
        final unauthorized = error is DioException &&
            (error.response?.statusCode == 401 || error.response?.statusCode == 403);
        if (unauthorized) await PerfumiaApi.instance.clearLocalSession();
        if (!mounted) return;
        setState(() {
          if (unauthorized) signedIn = false;
          profile = null;
          loadingProfile = false;
        });
      }
    } else {
      setState(() => profile = null);
    }
  }

  Future<void> updateNotification(String key, bool value) async {
    setState(() {
      if (key == 'emailNotifications') {
        emailNotifications = value;
      } else {
        orderUpdates = value;
      }
    });
    if (signedIn) {
      try {
        await PerfumiaApi.instance.updateSettings({key: value});
      } catch (error) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiError(error))));
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.symmetric(horizontal: 22),
      children: [
        const BrandHeader('YOUR ACCOUNT'),
        if (!signedIn) ...[
          _AuthHeroCard(
            onSignIn: () async {
              final changed = await Navigator.push<bool>(
                context,
                MaterialPageRoute(builder: (context) => const WelcomeAuthPage()),
              );
              if (changed == true) await refresh();
            },
          ),
        ] else ...[
          _ProfileSummaryCard(profile: profile, loading: loadingProfile),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const UserAccountHub())),
            icon: const Icon(Icons.apps_outlined), label: const Text('Orders, invoices, notifications & support'),
          ),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: () async {
              final updated = await Navigator.push<bool>(context, MaterialPageRoute(
                builder: (_) => WorkspaceEditor(
                  title: 'Edit profile', path: '/user/profile', method: 'PATCH',
                  fields: const ['name'],
                  initial: {'name': profile?['name'] ?? (profile?['user'] is Map ? profile!['user']['name'] : '')},
                ),
              ));
              if (updated == true) await refresh();
            },
            icon: const Icon(Icons.edit_outlined),
            label: const Text('Edit profile'),
          ),
          const SizedBox(height: 18),
          OutlinedButton.icon(
            onPressed: () async {
              await PerfumiaApi.instance.logout();
              await refresh();
            },
            icon: const Icon(Icons.logout),
            label: const Text('Sign out'),
          ),
        ],
        const SizedBox(height: 22),
        const Text('APP PREFERENCES', style: TextStyle(color: rose, letterSpacing: 2)),
        SwitchListTile(
          title: const Text('Dark mode'),
          value: widget.dark,
          onChanged: (v) => widget.onSettings(theme: v),
        ),
        const Divider(),
        const Text('NOTIFICATIONS', style: TextStyle(color: rose, letterSpacing: 2)),
        SwitchListTile(
          title: const Text('Email notifications'),
          value: emailNotifications,
          onChanged: (v) => updateNotification('emailNotifications', v),
        ),
        SwitchListTile(
          title: const Text('Order updates'),
          value: orderUpdates,
          onChanged: (v) => updateNotification('orderUpdates', v),
        ),
        const SizedBox(height: 24),
        Center(
          child: Text(
            'PERFUMIA · Crafted with care',
            style: TextStyle(
              color: Theme.of(context).brightness == Brightness.dark ? Colors.white60 : const Color(0xFF887579),
              fontSize: 11.5,
            ),
          ),
        ),
        const SizedBox(height: 20),
      ],
    );
  }
}

class _AuthHeroCard extends StatelessWidget {
  const _AuthHeroCard({required this.onSignIn});

  final VoidCallback onSignIn;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(28),
        color: dark ? const Color(0xFF38272E) : sand,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: .65),
                  borderRadius: BorderRadius.circular(18),
                ),
                child: const Icon(Icons.favorite_border_rounded, color: rose, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Save your favorites and personalize your journey.',
                  style: GoogleFonts.playfairDisplay(fontSize: 24, height: 1.05),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Text(
            'Sign in or create an account to keep your picks, manage your profile, and access a tailored PERFUMIA experience.',
            style: TextStyle(fontSize: 12, height: 1.45),
          ),
          const SizedBox(height: 18),
          FilledButton(onPressed: onSignIn, child: const Text('Continue to account')),
        ],
      ),
    );
  }
}

class _ProfileSummaryCard extends StatelessWidget {
  const _ProfileSummaryCard({required this.profile, required this.loading});

  final Map<String, dynamic>? profile;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final name = profile?['name']?.toString() ?? 'PERFUMIA User';
    final email = profile?['email']?.toString() ?? '';
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(26),
        color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF443036) : sand,
      ),
      child: Row(
        children: [
          const CircleAvatar(
            radius: 32,
            backgroundColor: blush,
            child: Icon(Icons.person_outline_rounded, color: ink, size: 32),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: loading
                ? const SizedBox(height: 28, child: LinearProgressIndicator(color: rose))
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: GoogleFonts.playfairDisplay(fontSize: 24, fontWeight: FontWeight.w600)),
                      const SizedBox(height: 4),
                      Text(email, style: const TextStyle(fontSize: 12.5, color: rose)),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

class WelcomeAuthPage extends StatelessWidget {
  const WelcomeAuthPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(22, 18, 22, 22),
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.arrow_back_ios_new_rounded),
              ),
            ),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(30),
                color: sand,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(
                        'PERFUMIA',
                        style: GoogleFonts.playfairDisplay(fontSize: 28, fontWeight: FontWeight.w700),
                      ),
                      const Spacer(),
                      Container(
                        width: 46,
                        height: 46,
                        decoration: BoxDecoration(
                          border: Border.all(color: rose.withValues(alpha: .25)),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.spa_outlined, color: rose),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'YOUR PERFUME ACCOUNT',
                    style: TextStyle(color: rose, fontSize: 10, letterSpacing: 2.2, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Keep your scent story beautifully organized.',
                    style: GoogleFonts.playfairDisplay(fontSize: 34, height: 1.02, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Sign in to access your profile, or create an account to begin your PERFUMIA journey.',
                    style: TextStyle(fontSize: 12.5, height: 1.45),
                  ),
                  const SizedBox(height: 18),
                  FilledButton(
                    onPressed: () async {
                      final done = await Navigator.push<bool>(
                        context,
                        MaterialPageRoute(builder: (context) => const LoginPage()),
                      );
                      if (done == true && context.mounted) Navigator.pop(context, true);
                    },
                    child: const Text('Sign in'),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton(
                    onPressed: () async {
                      final done = await Navigator.push<bool>(
                        context,
                        MaterialPageRoute(builder: (context) => const RegisterPage()),
                      );
                      if (done == true && context.mounted) Navigator.pop(context, true);
                    },
                    child: const Text('Create account'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            Row(
              children: const [
                Expanded(child: _MiniBenefit(icon: Icons.favorite_outline_rounded, title: 'Favorites', text: 'Save perfumes you love.')),
                SizedBox(width: 10),
                Expanded(child: _MiniBenefit(icon: Icons.notifications_none_rounded, title: 'Updates', text: 'Manage your preferences.')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _MiniBenefit extends StatelessWidget {
  const _MiniBenefit({required this.icon, required this.title, required this.text});

  final IconData icon;
  final String title;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF443036) : const Color(0xFFFFF1EC),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(color: blush.withValues(alpha: .7), borderRadius: BorderRadius.circular(14)),
            child: Icon(icon, color: rose, size: 18),
          ),
          const SizedBox(height: 12),
          Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5)),
          const SizedBox(height: 4),
          Text(text, style: const TextStyle(fontSize: 10.5, height: 1.35)),
        ],
      ),
    );
  }
}

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final email = TextEditingController();
  final password = TextEditingController();
  bool loading = false;
  String? error;

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> login() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      await PerfumiaApi.instance.login(email.text.trim(), password.text);
      if (mounted) {
        final isAdmin = PerfumiaApi.instance.currentRole == 'ADMIN';
        if (isAdmin) {
          Navigator.of(context).pushAndRemoveUntil(
            MaterialPageRoute(builder: (_) => const WorkspaceHome(admin: true)),
            (route) => route.isFirst,
          );
        } else {
          Navigator.pop(context, true);
        }
      }
    } catch (e) {
      if (mounted) setState(() => error = apiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(22, 18, 22, 22),
          children: [
            IconButton(
              onPressed: () => Navigator.pop(context),
              alignment: AlignmentDirectional.centerStart,
              icon: const Icon(Icons.arrow_back_ios_new_rounded),
            ),
            const SizedBox(height: 8),
            _AuthTopPanel(
              eyebrow: 'WELCOME BACK',
              title: 'Sign in to your PERFUMIA account.',
              subtitle: 'Continue your collection and personal scent journey.',
            ),
            const SizedBox(height: 18),
            TextField(controller: email, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: 14),
            TextField(controller: password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
            const SizedBox(height: 18),
            FilledButton(onPressed: loading ? null : login, child: Text(loading ? 'Signing in...' : 'Sign in')),
            if (error != null) ...[
              const SizedBox(height: 12),
              Text(error!, style: const TextStyle(color: Colors.red)),
            ],
            const SizedBox(height: 8),
            TextButton(onPressed: () => Navigator.push(context,
              MaterialPageRoute(builder: (_) => const AccountSecurityPage(recovery: true))),
              child: const Text('Forgot password?')),
            const SizedBox(height: 14),
            TextButton(
              onPressed: () async {
                final done = await Navigator.push<bool>(
                  context,
                  MaterialPageRoute(builder: (_) => const RegisterPage()),
                );
                if (!context.mounted) return;
                if (done == true) Navigator.pop(context, true);
              },
              child: const Text('Need an account? Create one'),
            ),
          ],
        ),
      ),
    );
  }
}

class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final name = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  final confirm = TextEditingController();
  bool loading = false;
  String? error;

  @override
  void dispose() {
    name.dispose();
    email.dispose();
    password.dispose();
    confirm.dispose();
    super.dispose();
  }

  Future<void> register() async {
    if (name.text.trim().length < 2) {
      setState(() => error = 'Enter a valid name.');
      return;
    }
    if (password.text.length < 8) {
      setState(() => error = 'Password must be at least 8 characters.');
      return;
    }
    if (password.text != confirm.text) {
      setState(() => error = 'Passwords do not match.');
      return;
    }
    setState(() {
      loading = true;
      error = null;
    });
    try {
      await PerfumiaApi.instance.register(name.text.trim(), email.text.trim(), password.text);
      if (!mounted) return;
      final done = await Navigator.push<bool>(
        context,
        MaterialPageRoute(builder: (_) => VerifyEmailPage(email: email.text.trim())),
      );
      if (done == true && mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => error = apiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(22, 18, 22, 22),
          children: [
            IconButton(
              onPressed: () => Navigator.pop(context),
              alignment: AlignmentDirectional.centerStart,
              icon: const Icon(Icons.arrow_back_ios_new_rounded),
            ),
            const SizedBox(height: 8),
            _AuthTopPanel(
              eyebrow: 'CREATE ACCOUNT',
              title: 'Begin your PERFUMIA story.',
              subtitle: 'Create your account and verify your email to continue.',
            ),
            const SizedBox(height: 18),
            TextField(controller: name, decoration: const InputDecoration(labelText: 'Name')),
            const SizedBox(height: 14),
            TextField(controller: email, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: 14),
            TextField(controller: password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
            const SizedBox(height: 14),
            TextField(controller: confirm, obscureText: true, decoration: const InputDecoration(labelText: 'Confirm password')),
            const SizedBox(height: 18),
            FilledButton(onPressed: loading ? null : register, child: Text(loading ? 'Creating...' : 'Create account')),
            if (error != null) ...[
              const SizedBox(height: 12),
              Text(error!, style: const TextStyle(color: Colors.red)),
            ],
          ],
        ),
      ),
    );
  }
}

class VerifyEmailPage extends StatefulWidget {
  const VerifyEmailPage({super.key, required this.email});

  final String email;

  @override
  State<VerifyEmailPage> createState() => _VerifyEmailPageState();
}

class _VerifyEmailPageState extends State<VerifyEmailPage> {
  final code = TextEditingController();
  bool loading = false;
  bool resending = false;
  String? message;
  String? error;

  @override
  void dispose() {
    code.dispose();
    super.dispose();
  }

  Future<void> verify() async {
    if (code.text.trim().length != 6) {
      setState(() => error = 'Enter the 6-digit verification code.');
      return;
    }
    setState(() {
      loading = true;
      error = null;
      message = null;
    });
    try {
      final res = await PerfumiaApi.instance.verifyEmail(widget.email, code.text.trim());
      if (!mounted) return;
      setState(() => message = res['message']?.toString() ?? 'Email verified successfully.');
      Future.delayed(const Duration(milliseconds: 500), () {
        if (mounted) Navigator.pop(context, true);
      });
    } catch (e) {
      if (mounted) setState(() => error = apiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> resend() async {
    setState(() {
      resending = true;
      error = null;
      message = null;
    });
    try {
      final res = await PerfumiaApi.instance.resendVerification(widget.email);
      if (mounted) setState(() => message = res['message']?.toString() ?? 'Verification code sent.');
    } catch (e) {
      if (mounted) setState(() => error = apiError(e));
    } finally {
      if (mounted) setState(() => resending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(22, 18, 22, 22),
          children: [
            IconButton(
              onPressed: () => Navigator.pop(context),
              alignment: AlignmentDirectional.centerStart,
              icon: const Icon(Icons.arrow_back_ios_new_rounded),
            ),
            const SizedBox(height: 8),
            _AuthTopPanel(
              eyebrow: 'VERIFY EMAIL',
              title: 'Enter the code sent to your email.',
              subtitle: widget.email,
            ),
            const SizedBox(height: 18),
            TextField(
              controller: code,
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
              decoration: const InputDecoration(labelText: '6-digit code'),
            ),
            const SizedBox(height: 18),
            FilledButton(onPressed: loading ? null : verify, child: Text(loading ? 'Verifying...' : 'Verify email')),
            const SizedBox(height: 10),
            OutlinedButton(onPressed: resending ? null : resend, child: Text(resending ? 'Sending...' : 'Resend code')),
            if (message != null) ...[
              const SizedBox(height: 12),
              Text(message!, style: const TextStyle(color: rose)),
            ],
            if (error != null) ...[
              const SizedBox(height: 12),
              Text(error!, style: const TextStyle(color: Colors.red)),
            ],
          ],
        ),
      ),
    );
  }
}

class _AuthTopPanel extends StatelessWidget {
  const _AuthTopPanel({required this.eyebrow, required this.title, required this.subtitle});

  final String eyebrow;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(28),
        color: sand,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            eyebrow,
            style: const TextStyle(color: rose, letterSpacing: 2, fontSize: 10, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          Text(
            title,
            style: GoogleFonts.playfairDisplay(fontSize: 31, height: 1.04, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          Text(subtitle, style: const TextStyle(fontSize: 12.5, height: 1.45)),
        ],
      ),
    );
  }
}
