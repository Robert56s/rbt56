<script>
	import { CATEGORIES, tools, toolsIn, toolNumber } from '$lib/tools';

	const groups = CATEGORIES.map((c) => ({ ...c, items: toolsIn(c.id) })).filter(
		(g) => g.items.length > 0
	);
	const loose = tools.filter((t) => !CATEGORIES.some((c) => c.id === t.category));
</script>

<svelte:head>
	<title>rbt56</title>
	<meta name="description" content="Small homemade tools that run in the browser." />
</svelte:head>

<section class="hero">
	<h1>rbt56</h1>
	<p class="lead">
		Small tools built for school or for a side project.
	</p>
</section>

{#each groups as group (group.id)}
	<section class="group">
		<p class="eyebrow">{group.name}</p>
		<p class="blurb">{group.blurb}</p>
		<ol class="list">
			{#each group.items as tool (tool.href)}
				<li>
					<span class="num">{String(toolNumber(tool)).padStart(2, '0')}</span>
					<div class="body">
						<h2>{tool.name}</h2>
						<p>{tool.summary}</p>
						<ul class="tags">
							{#each tool.tags as tag (tag)}
								<li>{tag}</li>
							{/each}
							<li class="state">{tool.state}</li>
						</ul>
					</div>
					<a class="btn" href={tool.href}>Open</a>
				</li>
			{/each}
		</ol>
	</section>
{/each}

{#if loose.length > 0}
	<section class="group">
		<p class="eyebrow">Other</p>
		<ol class="list">
			{#each loose as tool (tool.href)}
				<li>
					<span class="num">{String(toolNumber(tool)).padStart(2, '0')}</span>
					<div class="body">
						<h2>{tool.name}</h2>
						<p>{tool.summary}</p>
						<ul class="tags">
							{#each tool.tags as tag (tag)}
								<li>{tag}</li>
							{/each}
							<li class="state">{tool.state}</li>
						</ul>
					</div>
					<a class="btn" href={tool.href}>Open</a>
				</li>
			{/each}
		</ol>
	</section>
{/if}

<section class="group">
	<p class="eyebrow">Electronics reference</p>
	<p class="blurb">Interactive reference, in French.</p>
	<ol class="list">
		<li>
			<span class="num">FR</span>
			<div class="body">
				<h2>Component Packages</h2>
				<p>
					See the real size of a package before ordering it: chips from 0402 up, transistors, ICs,
					connectors, buttons and trimmers. Drawings at true scale after a ten second screen
					calibration, a 3D view, dimensions, pads and KiCad footprint names, a side by side
					comparator, a selection helper and a sheet to print at 1:1.
				</p>
				<ul class="tags">
					<li>electronics</li>
					<li>packages</li>
					<li>kicad</li>
					<li>3d</li>
					<li class="state">live</li>
				</ul>
			</div>
			<a class="btn" href="/packages/" rel="external">Open</a>
		</li>
	</ol>
</section>

<section class="group">
	<p class="eyebrow">Study notes</p>
	<p class="blurb">Interactive study notes, in French.</p>
	<ol class="list">
		<li>
			<span class="num">FR</span>
			<div class="body">
				<h2>ELE2307 Study Site</h2>
				<p>
					Statistical thermodynamics, lectures 1 to 6: the theory with interactive demos, a quiz per
					lecture, exercises with worked solutions and a commented formula sheet.
				</p>
				<ul class="tags">
					<li>physics</li>
					<li>thermodynamics</li>
					<li>exercises</li>
					<li class="state">live</li>
				</ul>
			</div>
			<a class="btn" href="/ele2307/" rel="external">Open</a>
		</li>
		<li>
			<span class="num">FR</span>
			<div class="body">
				<h2>INF1010 Study Site</h2>
				<p>
					Object-oriented programming in C++, modules 1 to 10: step-by-step execution demos, a quiz
					per module, exam-style exercises with worked solutions, a midterm review and a printable
					cheat sheet.
				</p>
				<ul class="tags">
					<li>programming</li>
					<li>c++</li>
					<li>exercises</li>
					<li class="state">live</li>
				</ul>
			</div>
			<a class="btn" href="/inf1010/" rel="external">Open</a>
		</li>
		<li>
			<span class="num">FR</span>
			<div class="body">
				<h2>Communication Protocols</h2>
				<p>
					How circuits talk to each other, one small step at a time: a short explanation, a demo to
					play with, a question. Four courses so far: UART, SPI, I2C and Camera Link, each one
					from the wires up to the wiring checklist, with a fault lab at the end.
				</p>
				<ul class="tags">
					<li>electronics</li>
					<li>uart</li>
					<li>spi</li>
					<li>i2c</li>
					<li>camera link</li>
					<li class="state">live</li>
				</ul>
			</div>
			<a class="btn" href="/protocoles/" rel="external">Open</a>
		</li>
	</ol>
</section>

<p class="note">More to come.</p>

<section class="misc">
	<p class="eyebrow">Misc</p>
	<a class="btn ghostLink" href="/hpr/" data-sveltekit-reload>hprEDI</a>
</section>

<style>
	.hero {
		margin-bottom: 2.5rem;
	}

	.hero h1 {
		font-size: clamp(2.4rem, 7vw, 3.4rem);
		letter-spacing: -0.03em;
		margin-bottom: 0.6rem;
	}

	.lead {
		font-size: 1.1rem;
		color: var(--textDim);
		max-width: 46ch;
	}

	.group {
		margin-bottom: 2.2rem;
	}

	.blurb {
		font-size: 0.95rem;
		color: var(--textDim);
		max-width: 62ch;
		margin: -0.5rem 0 1rem;
	}

	.list {
		list-style: none;
		display: grid;
		gap: 0.9rem;
	}

	.list > li {
		display: flex;
		align-items: center;
		gap: 1.1rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		padding: 1.1rem 1.25rem;
		transition: border-color 0.3s, transform 0.3s;
	}

	.list > li:hover {
		border-color: var(--lineStrong);
		transform: translateY(-2px);
	}

	.num {
		font-family: var(--mono);
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--blue);
		background: #e3eff6;
		border-radius: 999px;
		padding: 0.15rem 0.6rem;
		align-self: flex-start;
	}

	.body {
		flex: 1;
		min-width: 0;
	}

	.body h2 {
		margin-bottom: 0.25rem;
	}

	.body p {
		margin-bottom: 0.7rem;
		font-size: 0.95rem;
		color: var(--textDim);
	}

	.tags {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.tags li {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--textDim);
		background: var(--surfaceSunk);
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.1rem 0.6rem;
	}

	.tags li.state {
		color: var(--green);
		background: #e6f4ec;
		border-color: #c6e5d4;
	}

	.misc {
		margin-top: 2.5rem;
		padding-top: 1.6rem;
		border-top: 1px solid var(--line);
	}

	.ghostLink {
		background: var(--surface);
		color: var(--text);
		border: 1px solid var(--lineStrong);
	}

	.ghostLink:hover {
		background: var(--surfaceHover);
		color: var(--text);
	}

	@media (max-width: 620px) {
		.list > li {
			flex-wrap: wrap;
		}

		.list .btn {
			width: 100%;
			text-align: center;
		}
	}
</style>
