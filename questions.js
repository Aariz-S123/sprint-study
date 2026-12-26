// Original practice bank. Each row has a prompt, key, distractors, rationale.
// Modules share no stems. The harder route substitutes the final items per domain.
const Bank = (() => {
const reading = {
'Craft and Structure': [
'The council’s endorsement was provisional: members would reconsider if the survey uncovered nesting sites. What does “provisional” mean here?|Conditional|Enthusiastic|Unanimous|Delayed|The decision depends on what the survey reveals.',
'The curator resisted the temptation to impose a single narrative on the exhibition, allowing visitors to trace their own paths. What does “impose” most nearly mean?|Force into place|Discover by chance|Explain in detail|Withdraw publicly|A prescribed interpretation would restrict visitors’ freedom.',
'“Our town has two clocks,” Mara said. “One sits above the post office. The other is the long shadow of the grain elevator, telling us when to go home.” What does the second clock illustrate?|A familiar landmark can serve a practical purpose.|The post office clock is inaccurate.|Mara wants to relocate the elevator.|The town is abandoning agriculture.|The changing shadow helps people judge the time.',
'For decades the hillside was described as barren. A survey of the soil, however, revealed an intricate network of fungal threads. How is this text organized?|An accepted view is complicated by a discovery.|A hypothesis is followed by a failed experiment.|Two methods are ranked by cost.|A solution is followed by its drawbacks.|The survey challenges the apparent absence of life.',
'Text 1: The play’s long pauses give audiences time to notice small changes in the actors’ expressions. Text 2: The extended silences interrupt the story so often that its tension dissipates. What would both critics agree on?|Silence is a prominent feature of the play.|The actors lack subtlety.|The play successfully sustains suspense.|The audience needs a shorter script.|The critics differ over the effect of the pauses, not their presence.',
'The botanist collected seeds from just one valley. This constraint made the project manageable, though it also narrowed the range of conditions represented. What does the second sentence accomplish?|It explains a tradeoff in the study design.|It questions whether seeds can be collected.|It proposes collecting additional species.|It denies that climate varies within the valley.|The sentence identifies both a benefit and a limitation.',
'When her first prototype cracked, Lin did not discard it. Instead she mounted it above her desk, a small atlas of the stresses her next design must withstand. Why call the prototype an atlas?|The cracks mapped useful information for future work.|The object was designed to aid navigation.|Lin intended to sell her design abroad.|The cracks formed a decorative landscape.|Failure locations guide the redesign just as a map guides a traveler.',
'Few critics dispute the novel’s technical precision. Its emotional reach, by contrast, remains a matter of vigorous debate. What is the function of the first sentence?|It establishes a consensus against which disagreement is highlighted.|It announces the author’s rejection of precision.|It explains the source of the novel’s popularity.|It gives evidence that the novel lacks emotion.|The contrast is between agreement on craft and debate over impact.',
'The finding tempered the researchers’ optimism, but it did not extinguish their interest. What does “tempered” mean?|Moderated|Confirmed|Expressed|Provoked|The finding reduced their optimism without ending their interest.',
'The pianist’s spare arrangement left every hesitation exposed. What does “spare” most nearly mean?|Minimal|Additional|Forgiving|Accidental|The absence of embellishment makes even a hesitation audible.',
'The colony’s boundary appeared fixed on the map. On foot, however, surveyors found a gradual shift in the proportion of occupied burrows. What does the contrast emphasize?|A simplified depiction conceals a gradual transition.|The surveyors were unable to locate any burrows.|The map was drawn before the colony formed.|Burrows can only be counted from above.|A sharp line represents what is actually a gradient.',
'A restoration may be faithful to a building’s earliest plans yet erase centuries of later use. This is precisely what troubled Imani about the freshly polished hall. Why include the first sentence?|To frame a tension that informs Imani’s reaction|To identify the architect of the original building|To argue that the hall is structurally unsafe|To establish that restoration is always impossible|Her unease reflects competing ideas of historical fidelity.',
'Text 1: Recording oral histories preserves voices excluded from official archives. Text 2: Interviewers’ questions shape which memories emerge, so recordings cannot be treated as neutral transcripts of the past. How would the second writer likely respond to the first?|Acknowledge the value of recordings while urging attention to how they are produced.|Reject oral history because recordings exclude all personal memories.|Insist that official archives are entirely objective.|Claim that interviewers should supply the answers themselves.|The second writer raises a methodological caution without dismissing the source.',
'Although the treaty’s language was elastic, both parties initially read it as a precise commitment. What does “elastic” mean?|Open to varying interpretations|Likely to expire soon|Written in several languages|Enforced without exception|The contrast with precision signals interpretive flexibility.',
'“I had called it my garden. Yet the wind planted the asters, the birds delivered the cherries, and the rain chose where the paths would run.” What is the passage’s central rhetorical move?|It qualifies a claim of ownership by listing other sources of agency.|It blames natural forces for a failed harvest.|It uses an analogy to distinguish two gardening methods.|It equates ownership with the right to control the weather.|The initial possessive is reconsidered as nature’s contributions accumulate.',
'What the reviewer called an absence of structure was, to the composer, the structure itself: each musician was required to yield the melody when another entered. How does the final clause function?|It specifies a rule underlying the apparent disorder.|It establishes the reviewer’s authority to assess music.|It explains why the composer abandoned the piece.|It clarifies that the melody was always played in unison.|The transfer rule offers evidence of deliberate organization.'
],
'Information and Ideas': [
'In a greenhouse trial, seedlings received equal water and soil but different hours of light. After four weeks, the eight-hour group averaged 12 cm tall and the twelve-hour group 16 cm. Which conclusion is supported?|The twelve-hour group was taller on average in this trial.|Every plant in the twelve-hour group exceeded 12 cm.|Increasing light always increases height.|Water had no effect on growth.|The two averages differ by 4 cm. Individual heights and other light levels are unknown.',
'A ferry operator predicts that adding bicycle racks will attract new riders rather than merely changing how current riders reach the dock. Which finding best supports this prediction?|Many people using the new racks report never having taken the ferry before.|Most longtime riders say they like the racks.|The racks cost less than expected.|Several passengers bring folding bicycles instead.|First-time riders using the racks directly support the prediction.',
'When nocturnal moths were excluded from a group of flowers, seed production fell even though daytime insect visits remained unchanged. What does this suggest?|Nighttime visitors may contribute to seed production.|Moths prevent daytime insects from feeding.|Only daytime insects can pollinate the flowers.|Nighttime temperatures increased during the study.|The reduction followed moth exclusion while daytime visits stayed stable.',
'Library loans, spring → fall: fiction 420 → 460, history 180 → 175, science 210 → 270. Which category had the largest numerical increase?|Science|Fiction|History|Fiction and science tied|Science gained 60, fiction gained 40 and history declined by 5.',
'Under a microscope, a seemingly smooth feather has hundreds of tiny interlocking structures. When disturbed, these structures can be joined again by running the feather through a beak. What is the main idea?|Feather structure helps explain how birds repair minor disruptions.|Feathers are smooth at all scales.|Birds need new feathers after every disturbance.|Microscopes alter the shape of feathers.|The interlocking parts can be reconnected during preening.',
'An archaeologist suggests that stone tools found inland arrived through trade with coastal settlements. Which evidence would most strengthen the suggestion?|The stone occurs only near the coast, and coastal tools show matching manufacturing marks.|The inland settlement had several wells.|Stone tools are heavier than bone tools.|The tools were found at different depths in one pit.|The material source and matching techniques connect the inland objects to the coast.',
'Before a tunnel opened, 70% of commuters surveyed drove alone. A year later the figure was 58%, but the second survey included many more university students. Why is a causal conclusion uncertain?|The samples differed in composition.|The second percentage is less than the first.|Both surveys used percentages.|The tunnel was open for a full year.|A different mix of respondents could explain some of the change.',
'A translator keeps several words from the original language, explaining them only through context. She says readers should briefly experience the uncertainty of entering an unfamiliar place. What is her main aim?|To make the reading experience reflect a newcomer’s uncertainty|To eliminate every ambiguity in the text|To provide a comprehensive bilingual dictionary|To show that the original words are untranslatable|Her stated aim links linguistic unfamiliarity to entering a new place.',
'Researchers found that volunteers recalled more items from a list after drawing them than after copying their names. They propose that coordinating movement with visual imagery matters. Which result would most challenge that explanation?|Simply imagining each drawing without moving produced the same improvement.|Participants enjoyed drawing more than copying.|Large drawings required more paper.|Copying names twice took longer than copying once.|Equal gains without movement weaken the proposed need for coordination.',
'Marsh plots with dense reeds lost 2 cm of soil during a storm. Sparse plots lost 7 cm. Dense plots were also farther from the open sea. What is needed to isolate the role of reeds?|Compare plots at similar distances from the sea with different reed densities.|Measure only the most densely vegetated plots.|Use different storms for each density.|Count the number of reed species in the region.|Holding exposure similar makes density the main difference.',
'An archive contains few letters from factory workers but many letters addressed to them. A historian warns that counting only authors will understate workers’ participation in correspondence. Which inference follows?|Recipients can provide evidence of a communication network even when their own letters are missing.|Workers never wrote letters.|Every surviving letter received an answer.|Archives contain equal numbers of incoming and outgoing letters.|A recipient is part of an exchange even when only one side survives.',
'Mean nesting success in two regions: North, shaded 68%, exposed 52%. South, shaded 61%, exposed 64%. Which statement best summarizes the pattern?|Shade was associated with higher success only in the North.|Shade increased success by 16 points in both regions.|Exposed sites performed best in both regions.|Shaded sites in the South outperformed all northern sites.|In the North shade leads by 16 points, in the South it trails by 3.',
'An artist painted successive views of a bridge from the same window at different hours. The bridge’s outlines barely change, yet at noon the river seems almost white and at dusk nearly black. Which claim is best supported?|The series explores how light alters the appearance of a stable scene.|The bridge was rebuilt between paintings.|The artist changed vantage points repeatedly.|The paintings document a decline in water quality.|The subject and viewpoint remain fixed while illumination changes.',
'In a memory study, people who generated examples outperformed those who merely read examples. When both groups later explained the examples aloud, the difference disappeared. Which interpretation fits both findings?|An additional active task may reduce the advantage of generating examples.|Reading examples prevents later learning.|Generating examples is always superior to explaining them.|Speaking aloud must reduce performance in both groups.|The gap vanished after both groups actively explained the examples.',
'Two lakes have the same mean annual temperature. Only one supports a fish whose eggs fail after three consecutive days above 24°C. Which observation would best explain the distribution?|Only the lake without the fish regularly exceeds 24°C for several consecutive days during spawning.|Both lakes freeze each winter.|The lake with fish has a slightly higher average winter temperature.|Both lakes reach 25°C for one afternoon in summer.|The relevant threshold involves duration during egg development, which annual means obscure.',
'When neighborhood A introduced free transit, bus trips rose 18%. In B, which retained fares, trips rose 15% after both neighborhoods gained more frequent service. Which interpretation is most defensible?|The increase in A alone cannot identify the effect of eliminating fares.|Removing fares caused exactly an 18% increase.|The service change had no effect in A.|Fares explain all differences in travel between the neighborhoods.|A shared service change and the rise in B complicate any attribution to fares alone.'
],
'Expression of Ideas': [
'The material is light enough to float. _____, it can support a load many times its own weight. Which transition fits?|Nevertheless|For instance|Consequently|Similarly|The second fact is surprising given the first.',
'Notes: The North Trail is 4 km long. The Lake Trail is 9 km long. Both start at the visitor center. Which sentence emphasizes a similarity?|Both trails begin at the visitor center.|The Lake Trail is 5 km longer than the North Trail.|Only the North Trail is 4 km long.|The trails differ in length.|Only the shared starting point emphasizes a similarity.',
'Some plants close their leaves when touched. _____, the sensitive plant rapidly folds its leaflets in response to contact. Which transition fits?|For example|Instead|Even so|In contrast|The second sentence supplies a specific instance.',
'The river flooded the only access road. _____, the delivery had to be postponed. Which transition fits?|As a result|In comparison|Nevertheless|To illustrate|The delay follows from the flooded road.',
'Notes: Curator Sam Lee organized a 2021 exhibit of local textiles. It featured 45 quilts. Which sentence introduces Lee and identifies the scope of the exhibit?|In 2021, curator Sam Lee organized an exhibition of 45 local quilts.|The exhibition included textiles.|Sam Lee worked as a curator in 2021.|Local artists sometimes make quilts.|The correct sentence identifies the person, event and number of works.',
'The early model measured only temperature. _____, the current model records humidity and air pressure as well. Which transition fits?|By contrast|In other words|For this reason|Likewise|The models differ in the range of measurements.',
'Notes: Studio A uses salvaged wood. Studio B melts discarded glass. Both aim to reduce waste. Which sentence emphasizes a difference in how the studios pursue their shared goal?|To reduce waste, Studio A reuses wood while Studio B remelts glass.|Both studios are interested in reducing waste.|Studio A and Studio B are two studios.|Discarded glass can be melted.|The contrast names both materials and the common aim.',
'The catalog incorrectly lists the sculpture as bronze. _____, it is painted plaster. Which transition fits?|In fact|Accordingly|Similarly|For example|The second sentence corrects the catalog entry.',
'The software compresses repeated patterns into short codes. _____, a sequence of fifty identical marks can be stored as a count and a single mark. Which transition fits?|For instance|Conversely|Nonetheless|Meanwhile|The sequence is a concrete illustration of compression.',
'Notes: An observatory opened in 1970. A second telescope was added in 1985. A digital camera was installed in 1992. Which sentence emphasizes the timing of the second telescope relative to the opening?|The observatory acquired its second telescope 15 years after it opened.|The camera arrived seven years after the second telescope.|The observatory opened in 1970.|Two telescopes were in place by 1992.|Subtract 1970 from 1985 to obtain the requested interval.',
'The study detected no difference in average speed. _____, the runners wearing the new shoes reported less discomfort, a result that merits further investigation. Which transition fits?|Even so|Hence|That is|In the same way|A potentially useful finding contrasts with the lack of a speed benefit.',
'Following a drought, the first rains run off compacted soil instead of soaking in. _____, a brief downpour may do little to restore groundwater. Which transition fits?|Consequently|In contrast|Previously|For instance|The runoff explains why rainfall may fail to replenish underground reserves.',
'Notes: A poet initially published anonymously in 1910. Her name first appeared on the 1922 edition. Which choice emphasizes the delay in public attribution?|Twelve years passed between anonymous publication and the first edition bearing the poet’s name.|A poet wrote a book.|The first edition appeared in 1910.|The 1922 edition listed a name.|The interval and both endpoints make the delay explicit.',
'Notes: In one trial a filter removed 92% of particles larger than 5 microns. Smaller particles were not tested. Which sentence reports the finding without overgeneralizing?|In the trial, the filter removed 92% of particles larger than 5 microns.|The filter removes 92% of all pollutants.|The filter cannot remove small particles.|Exactly 8% of all particles pass through the filter.|Only the tested size range and context are justified.'
],
'Standard English Conventions': [
'The collection of photographs _____ in a climate-controlled room. Which choice follows standard English conventions?|is stored|are stored|have been stored|were stored|The subject is the singular noun collection.',
'By the time the doors opened yesterday, the musicians _____ their rehearsal.|had completed|will complete|complete|are completing|The rehearsal ended before another past event.',
'The team needed three _____ rope, gloves, and a compass.|items:|items, including:|items;|items that:|A colon introduces the list after a complete clause.',
'Walking through the orchard, _____|Mira noticed a broken branch.|a broken branch caught Mira’s eye.|there was a broken branch.|the trees seemed taller to Mira.|The noun following the introductory modifier must name the walker.',
'The two _____ shared studio overlooks a courtyard. Which choice indicates that the studio belongs to both artists?|artists’|artist’s|artists|artist|A regular plural ending in s takes a final apostrophe to show possession.',
'The new battery lasts longer than the _____ it also weighs less.|old one;|old one,|old one|old one which|A semicolon separates two complete clauses.',
'Each of the competing designs _____ a different solution to the same problem.|offers|offer|have offered|are offering|Each is singular regardless of the plural noun after of.',
'The hikers packed food, filled their bottles, and _____ the route.|checked|checking|to check|a check of|The third verb must match the past-tense verbs packed and filled.',
'The first edition, which contains several handwritten _____ is kept behind glass.|notes,|notes|notes;|notes:|A comma closes the nonessential clause introduced by which.',
'The instrument can detect changes in _____ however, it cannot identify their cause.|pressure;|pressure,|pressure|pressure and|However connects two independent clauses here and needs a preceding semicolon or period.',
'Neither the assistants nor the lead researcher _____ available to answer questions at present.|is|are|were|have been|With neither…nor, the verb agrees with the nearer singular subject researcher.',
'To compare the two samples accurately, _____|the chemist weighed each on the same scale.|the same scale was used for both.|both samples required a scale.|a measurement was necessary.|The introductory purpose phrase needs an explicit actor who performs the comparison.',
'The guide explained how the lever worked and _____ the wheel turned in the opposite direction.|why|why did|why was|why had|An indirect question uses statement word order, without an inverted auxiliary.',
'The canyon, along with several smaller ravines, _____ evidence of ancient floods.|contains|contain|have contained|are containing|The parenthetical phrase does not change the singular subject canyon.',
'The samples were collected at two _____ one near the coast and another inland.|sites:|sites, namely:|sites that|sites;|A complete introductory clause can take a colon before an explanatory list.',
'What distinguishes these maps from earlier _____ their inclusion of seasonal waterways.|ones is|ones are|ones, is|ones, are|The subject is the entire singular what-clause. A comma must not separate it from its verb.'
]
};
const math = {
'Algebra': [
'If 5x − 13 = 27, what is x?|8|2.8|7|10|Add 13 and divide 40 by 5.',
'Which line has slope −3 and passes through (2, 5)?|y = −3x + 11|y = −3x − 1|y = 2x + 1|y = 3x − 1|In y = −3x + b, substitute 5 = −6 + b.',
'A printer charges $18 plus $0.06 per page. What is the greatest number of pages you can print for $30?|200|180|300|500|Divide the remaining $12 by $0.06.',
'If 2x + y = 19 and x − y = 5, what is y?|3|8|5|11|Add the equations to get 3x = 24. Then y = 8 − 5.',
'The line through (−2, 7) and (4, −5) has what slope?|-2|2|-0.5|0.5|Divide the change in y, −12, by the change in x, 6.',
'Which inequality is equivalent to 7 − 2x > 15?|x < −4|x > −4|x < 4|x > 4|Divide −2x > 8 by a negative number and reverse the inequality.',
'For what value of k do 3x + 2y = 9 and 6x + 4y = k have infinitely many solutions?|18|9|6|0|The second equation must be twice the first, including its constant.',
'At noon a tank holds 720 liters. At 3 pm it holds 540 liters. At the same constant rate, how many liters remain at 7 pm?|300|240|360|420|The tank loses 60 liters per hour over seven hours.',
'If 4(x − 3) = 2x + 6, what is 3x?|27|9|18|36|Expand and solve 2x = 18, then multiply x by 3.',
'The function f is linear. If f(3) = 12 and f(9) = 30, what is f(0)?|3|6|9|12|The slope is 18/6 = 3. Subtract 3 times 3 from 12.',
'A museum sold 80 tickets for $760. Adult tickets cost $12 and student tickets cost $8. How many adult tickets were sold?|30|20|40|50|All student tickets would cost $640. Divide the $120 difference by $4.',
'Which equation represents a line perpendicular to y = 4x + 7?|y = −x/4 + 2|y = x/4 + 2|y = −4x + 2|y = 4x − 7|Perpendicular slopes are negative reciprocals.',
'If 7a − 4b = 29 and 3a + 4b = 21, what is a?|5|2|4|10|Adding eliminates b, giving 10a = 50.',
'If 3m + 2 = 17, what is m − 1?|4|5|6|7|Subtract 2 and divide by 3 to get m = 5.',
'For what k does k(x − 2) + 6 = 4x + 1 have no solution?|4|2|3|6|Equal slopes require k = 4. Then the constants −2 and 1 differ.',
'Two lines intersect at (a,b). Their equations are 5x − 2y = 11 and 2x + 5y = 16. What is 7a + 3b?|27|16|5|43|Add the two equations directly.'
],
'Advanced Math': [
'What is the larger solution of x² − 7x + 10 = 0?|5|2|7|10|Factor as (x − 2)(x − 5).',
'If g(x) = 2x² − 3, what is g(−4)?|29|13|35|-35|Square −4 first to get 16, then double it and subtract 3.',
'A culture begins with 150 cells and doubles every 3 hours. How many cells are predicted after 12 hours?|2400|600|1200|4800|There are four doubling periods, so multiply 150 by 16.',
'What is the minimum value of f(x) = (x − 6)² − 8?|-8|6|-6|8|The square has a minimum of zero when x = 6.',
'For x ≠ 3, which expression equals (x² − 9)/(x − 3)?|x + 3|x − 3|x² + 3|1|Cancel the common factor x − 3 from the difference of squares.',
'If 2^(x+1) = 64, what is x?|5|4|6|7|Since 64 = 2⁶, x + 1 = 6.',
'Which value satisfies √(x + 5) = x − 1?|4|-1|1|6|Squaring yields (x − 4)(x + 1) = 0. The negative root fails the original equation.',
'The zeros of a monic quadratic are −4 and 7. What is its constant term?|-28|28|3|-3|The product of the roots is −28.',
'What is the positive solution of 3x² = 147?|7|49|21|14|Divide by 3 and take the positive square root of 49.',
'If f(x) = x + 3 and g(x) = x², what is g(f(2))?|25|7|10|16|First f(2) = 5, then g(5) = 25.',
'An investment loses 12% of its value each year. Which expression models its value after t years if it starts at $900?|900(0.88)^t|900(1.12)^t|900 − 12t|900(0.12)^t|Each year retains 88% of the previous value.',
'What is the x-coordinate of the vertex of y = x² + 8x + 11?|-4|4|-5|8|Use −b/(2a) = −8/2.',
'If x > 0 and x^(3/2) = 27, what is x?|9|3|81|18|The cube of √x is 27, so √x = 3.',
'If x² = 36 and x is negative, what is x?|-6|6|-18|-3|The negative square root of 36 is −6.',
'For what value of c does 2x² − 12x + c = 0 have exactly one real solution?|18|9|36|72|Set the discriminant 144 − 8c equal to zero.',
'The parabola y = x² + kx + 9 is tangent to y = 2x + 5. If k is positive, what is k?|6|2|4|8|At tangency x² + (k − 2)x + 4 has discriminant zero. Thus k − 2 = ±4, and only 6 is positive.'
],
'Problem-Solving and Data Analysis': [
'The mean of 6, 10, 13 and x is 11. What is x?|15|14|12|11|The total must be 44. Subtract the known sum of 29.',
'An item increases in price from $48 to $60. What is the percent increase? Enter the number without a percent sign.|25|12|20|24|The $12 increase divided by $48 is 0.25.',
'Of 120 students, 72 play sports. Of those who play sports, 18 also sing. What fraction of the athletes sing?|1/4|3/20|1/3|2/5|Use the 72 athletes as the denominator. 18/72 = 1/4.',
'In a random sample of 200 residents, 46 favor a new park. Based on the sample, how many of 4,000 residents are predicted to favor it?|920|460|800|1080|Multiply 46 by the population-to-sample ratio of 20.',
'A car travels 180 miles in 2.5 hours. What is its average speed in miles per hour?|72|75|90|65|Divide distance by elapsed time.',
'The ordered data are 3, 5, 7, 9, 21. If 21 is replaced by 31, which statistic stays the same?|Median|Mean|Range|Maximum|The middle value stays 7, while the total, maximum and range increase.',
'Equal volumes of 10% and 30% salt solutions are mixed. What percentage of the mixture is salt?|20%|15%|25%|40%|Equal volumes give the arithmetic mean of the concentrations.',
'An estimate of 56% has a margin of error of 4 percentage points. Which value falls outside the indicated interval?|61%|52%|57%|60%|The interval runs from 52% through 60%.',
'A price increases by 20% and then decreases by 20%. What percent of its original value remains?|96%|100%|80%|104%|The successive multipliers give 1.2 × 0.8 = 0.96.',
'A group of 12 has mean age 18 and another group of 8 has mean age 23. What is the combined mean age?|20|20.5|21|19|Divide 12 × 18 + 8 × 23 by 20.'
],
'Geometry and Trigonometry': [
'A right triangle has legs 8 and 15. What is the length of its hypotenuse?|17|19|23|13|The sum of the squared legs is 289, or 17².',
'A circle has circumference 14π. What is its area?|49π|196π|7π|28π|The radius is 7. Area is π times the squared radius.',
'Two similar triangles have corresponding side lengths in the ratio 2 to 5. If the smaller has area 12, what is the larger area?|75|30|60|150|Scale area by (5/2)².',
'What is the volume of a cylinder with radius 3 and height 8?|72π|24π|48π|192π|Use πr²h = π × 9 × 8.',
'An angle measuring 150 degrees has what radian measure?|5π/6|3π/4|5π/3|π/6|Multiply 150 by π/180.',
'In a right triangle, the side opposite angle A has length 7 and the hypotenuse has length 25. What is sin A?|7/25|24/25|7/24|24/7|Sine is opposite divided by hypotenuse.',
'What is the radius of the circle (x − 2)² + (y + 4)² = 81?|9|81|4|2|The right-hand side is the radius squared.',
'Two angles of a triangle measure 39° and 66°. How many degrees are in its third angle?|75|105|85|65|Subtract the two angles from 180.',
'A sector has radius 12 and central angle 75°. What is its arc length?|5π|10π|15π|25π|Use 75/360 of the circumference 24π.',
'A circle has equation x² + y² − 6x + 8y = 0. What is its radius?|5|25|7|10|Complete the squares to get (x − 3)² + (y + 4)² = 25.'
]
};

function random(seed) {
    return () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

function shuffle(items, rng) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

// Vary quantitative items on retakes while deriving the key and solution together.
function vary(line, rng) {
    const n = 3 + Math.floor(rng()*10);
    const a = n + 4;
    if (line.startsWith('If 5x −')) return `If 5x − 13 = ${5*n-13}, what is x?|${n}|${n+1}|${n+3}|${n-2}|Add 13 to get ${5*n}, then divide by 5.`;
    if (line.startsWith('A printer')) return `A printer charges $18 plus $0.06 per page. What is the greatest number of pages you can print for $${18+3*n}?|${50*n}|${50*n+300}|${50*n-20}|${50*n+50}|After the fixed fee, divide $${3*n} by $0.06.`;
    if (line.startsWith('If 4(x')) return `If 4(x − 3) = 2x + ${2*a-12}, what is 3x?|${3*a}|${a}|${2*a}|${4*a}|Expand and solve 2x = ${2*a}, then multiply x by 3.`;
    if (line.startsWith('What is the larger solution')) return `What is the larger solution of x² − ${n+2}x + ${2*n} = 0?|${n}|2|${n+2}|${2*n}|Factor as (x − 2)(x − ${n}).`;
    if (line.startsWith('A culture')) return `A culture begins with ${n*50} cells and doubles every 3 hours. How many cells are predicted after 12 hours?|${800*n}|${200*n}|${400*n}|${1600*n}|There are four doubling periods, so multiply ${n*50} by 16.`;
    if (line.startsWith('What is the positive solution')) return `What is the positive solution of 3x² = ${3*a*a}?|${a}|${a*a}|${3*a}|${2*a}|Divide by 3 and take the positive square root of ${a*a}.`;
    if (line.startsWith('The mean of 6')) return `The mean of 6, 10, 13 and x is ${a+1}. What is x?|${4*a-25}|${4*a-24}|${4*a-23}|${4*a-22}|The sum must be ${4*(a+1)}. Subtract 29.`;
    if (line.startsWith('A car travels')) return `A car travels ${a*10} miles in 2.5 hours. What is its average speed in miles per hour?|${4*a}|${5*a}|${6*a}|${3*a}|Divide ${10*a} by 2.5.`;
    if (line.startsWith('A circle has circumference')) return `A circle has circumference ${2*a}π. What is its area?|${a*a}π|${4*a*a}π|${a}π|${2*a}π|The radius is ${a}. Multiply its square by π.`;
    if (line.startsWith('What is the volume of a cylinder')) return `What is the volume of a cylinder with radius 3 and height ${a}?|${9*a}π|${3*a}π|${6*a}π|${18*a}π|Multiply the base area 9π by ${a}.`;
    if (line.startsWith('What is the radius of the circle')) return `What is the radius of the circle (x − 2)² + (y + 4)² = ${a*a}?|${a}|${a*a}|4|2|The right-hand side is the radius squared.`;
    return line;
}

function moduleQuestions(index, challenge, seed) {
    const rng = random(seed + index);
    const result = [];
    const data = index < 2 ? reading : math;
    // Two alternate questions per domain make the second module adaptive.
    for (const [topic, lines] of Object.entries(data)) {
        const count = (lines.length - 2) / 2;
        let pool = lines.slice(0, count);
        if (index % 2) {
            pool = lines.slice(count, 2 * count);
            if (challenge) pool.splice(-2, 2, ...lines.slice(-2));
        }
        for (const line of shuffle(pool, rng)) {
            const [prompt, key, b, c, d, why] = (index >= 2 ? vary(line, rng) : line).split('|');
            result.push({topic, prompt, key, why, choices: shuffle([key,b,c,d],rng)});
        }
    }
    if (index >= 2) {
        const numeric = result.filter(q => /^-?\d+$/.test(q.key));
        for (const q of shuffle(numeric, rng).slice(0,5)) q.choices = null;
        return shuffle(result, rng);
    }
    return result;
}

function correct(q, value) {
    if (!value?.trim()) return false;
    if (q.choices) return value === q.key;
    const s = value.trim().replace('−','-');
    if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:\/\d+)?$/.test(s)) return false;
    const [n,d=1] = s.split('/').map(Number);
    return d !== 0 && Number.isFinite(d) && n/d === Number(q.key);
}

return {moduleQuestions, correct, random, shuffle};
})();
if (typeof module !== 'undefined') module.exports = Bank;
