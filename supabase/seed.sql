-- Optional sample data so the map and dashboard are not empty for a demo.
-- Run after schema.sql. Times are relative to now(), so the data always looks recent.
-- To remove it later:  delete from public.reports where id like 'CIV-S%';

insert into public.reports (id, title, category, priority, department, summary, reason, confidence, ai_priority, ai_source, description, landmark, lat, lng, area, photo, created_at) values
('CIV-S1001','Open manhole on Karve Road footpath','Drainage / sewage','Critical','Drainage','Manhole cover missing on a busy footpath, about 1 m deep.','Immediate fall risk for pedestrians.',0.93,'Critical','sample','','Near Karve Road bus stop',18.5049,73.8170,'Kothrud','',now() - interval '10 hours'),
('CIV-S1002','Large pothole at Baner Road junction','Pothole / road damage','High','Roads','Wide pothole across one lane at a signal junction.','Two-wheelers swerve into traffic to avoid it.',0.90,'High','sample','','Baner Road signal',18.5596,73.7799,'Baner','',now() - interval '67 hours'),
('CIV-S1003','Garbage pile beside Aundh market','Garbage / waste','Medium','Solid Waste Management','Uncollected household waste spilling onto the road.','Health nuisance; not blocking traffic.',0.88,'Medium','sample','','Behind Aundh vegetable market',18.5615,73.8091,'Aundh','',now() - interval '93 hours'),
('CIV-S1004','Three streetlights out on FC Road lane','Broken streetlight','High','Electrical','Stretch of lane completely dark after 7 pm.','Safety risk for pedestrians at night.',0.82,'High','sample','','Lane behind FC Road',18.5246,73.8415,'Deccan','',now() - interval '37 hours'),
('CIV-S1005','Burst water pipeline flooding road','Water leak / pipeline','Critical','Water Supply','Clean water gushing from a broken main onto the road.','Major water loss and road flooding.',0.95,'Critical','sample','','Airport Road, Viman Nagar',18.5622,73.9167,'Viman Nagar','',now() - interval '2 hours'),
('CIV-S1006','Fallen tree branch blocking lane','Fallen tree','High','Garden','Large branch lying across half the lane.','Blocks traffic in one direction.',0.86,'High','sample','','Near Swargate bus depot',18.5010,73.8630,'Swargate','',now() - interval '161 hours'),
('CIV-S1007','Footpath blocked by stalls on MG Road','Encroachment','Low','Anti-encroachment','Hawker stalls occupy the full footpath width.','Inconvenience; no immediate danger.',0.74,'Low','sample','','MG Road, Camp',18.5165,73.8780,'Camp','',now() - interval '282 hours'),
('CIV-S1008','Overflowing drain on Solapur Road','Drainage / sewage','High','Drainage','Sewage overflowing onto the service road.','Health hazard and slippery surface.',0.87,'High','sample','','Hadapsar Gadital',18.5030,73.9280,'Hadapsar','',now() - interval '212 hours'),
('CIV-S1009','Cracked road surface near Kothrud depot','Pothole / road damage','Medium','Roads','Surface cracks and small potholes over 20 m.','Will worsen but not urgent.',0.80,'Medium','sample','','Kothrud depot',18.5000,73.8040,'Kothrud','',now() - interval '328 hours'),
('CIV-S1010','Streetlight flickering near Pashan circle','Broken streetlight','Low','Electrical','Single light flickering intermittently.','Other lights still working nearby.',0.78,'Low','sample','','Pashan circle',18.5390,73.7950,'Aundh','',now() - interval '393 hours')
on conflict (id) do nothing;

insert into public.status_updates (report_id, status, dept, note, officer, created_at) values
('CIV-S1002','Verified','Roads','Site inspected',null,now() - interval '63 hours'),
('CIV-S1002','Assigned','Roads','Assigned to Baner road crew',null,now() - interval '46 hours'),
('CIV-S1002','In progress','Roads','Patching scheduled tonight',null,now() - interval '22 hours'),
('CIV-S1003','Assigned','Solid Waste Management','Extra pickup assigned',null,now() - interval '88 hours'),
('CIV-S1005','Verified','Water Supply','Emergency team alerted',null,now() - interval '1 hour'),
('CIV-S1006','Verified','Garden','',null,now() - interval '159 hours'),
('CIV-S1006','Resolved','Garden','Branch cleared by garden team',null,now() - interval '139 hours'),
('CIV-S1010','Assigned','Electrical','',null,now() - interval '380 hours'),
('CIV-S1010','Resolved','Electrical','Choke replaced',null,now() - interval '347 hours');

insert into public.votes (report_id, voter) values
('CIV-S1001','seed-1'),('CIV-S1001','seed-2'),('CIV-S1001','seed-3'),('CIV-S1001','seed-4'),
('CIV-S1002','seed-1'),('CIV-S1002','seed-2'),('CIV-S1003','seed-1'),
('CIV-S1005','seed-1'),('CIV-S1005','seed-2'),('CIV-S1007','seed-1')
on conflict do nothing;
