
const components = [
  { icon: "🧠", name: "Processor", desc: "Choose your CPU", count: "AMD · Intel" },
  { icon: "🎮", name: "Graphics Card", desc: "Power your games", count: "NVIDIA · AMD" },
  { icon: "🔩", name: "Motherboard", desc: "The heart of your PC", count: "ATX · Micro ATX" },
  { icon: "⚡", name: "Memory", desc: "Fast DDR5 memory", count: "DDR4 · DDR5" },
  { icon: "💾", name: "Storage", desc: "Room for everything", count: "NVMe · SATA" },
  { icon: "🔋", name: "Power Supply", desc: "Reliable power", count: "80+ Gold · Platinum" },
  { icon: "❄️", name: "Cooling", desc: "Keep temperatures low", count: "Air · Liquid" },
  { icon: "🖥️", name: "PC Case", desc: "Your build's home", count: "ATX · Mini ITX" },
];

export default function Home() {
  return (
    <>
      <header className="container nav">
        <a href="#" className="logo">MOBO<span>MV.</span></a>
        <nav className="nav-links">
          <a href="#builder">PC Builder</a>
          <a href="#components">Components</a>
          <a href="#how">How it works</a>
        </nav>
        <a href="#builder" className="nav-cta">Start building ↗</a>
      </header>

      <main>
        <section className="container hero" id="builder">
          <div>
            <div className="eyebrow">YOUR BUILD. YOUR RULES.</div>
            <h1>Build your<br />dream <span>PC.</span></h1>
            <p>
              Your ultimate PC building playground. Explore components,
              create your dream setup and bring your perfect gaming rig to life.
            </p>
            <div className="hero-actions">
              <a href="#components" className="primary-btn">Explore components ↗</a>
              <a href="#how" className="secondary-btn">How it works</a>
            </div>
          </div>

          <div className="pc-stage">
            <div className="pc-glow" />
            <div className="pc-tower">
              <div className="pc-glass">
                <div className="fan" />
                <div className="fan" />
                <div className="fan" />
              </div>
            </div>
            <div className="pc-label">MOBO SERIES / 001</div>
          </div>
        </section>

        <section className="section" id="components">
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="eyebrow">PICK YOUR PARTS</div>
                <h2>Every component matters.</h2>
              </div>
              <p>Eight categories. Endless possibilities.</p>
            </div>

            <div className="component-grid">
              {components.map((item) => (
                <a href="#builder" className="component-card" key={item.name}>
                  <div className="component-icon">{item.icon}</div>
                  <h3>{item.name}</h3>
                  <p>{item.desc}</p>
                  <p style={{ marginTop: 15, color: "var(--green)" }}>
                    {item.count}
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="how">
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="eyebrow">SIMPLE BY DESIGN</div>
                <h2>Your PC journey starts here.</h2>
              </div>
            </div>

            <div className="steps">
              <div className="step">
                <div className="step-number">01 / EXPLORE</div>
                <h3>Choose your parts</h3>
                <p>Browse processors, graphics cards, memory and everything your PC needs.</p>
              </div>
              <div className="step">
                <div className="step-number">02 / CUSTOMIZE</div>
                <h3>Make it yours</h3>
                <p>Put together a setup that matches your performance goals and style.</p>
              </div>
              <div className="step">
                <div className="step-number">03 / BUILD</div>
                <h3>Bring it to life</h3>
                <p>Get ready to turn your dream PC into a real machine.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container">
          <a href="#" className="logo">MOBO<span>MV.</span></a>
          <p style={{ marginTop: 12 }}>Build something extraordinary. © 2026 MoboMV.</p>
        </div>
      </footer>
    </>
  );
}
