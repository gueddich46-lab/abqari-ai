import unittest
from core import EvidenceStore, Fact, Request

def f(i,s,k,v,obj="",**kw):
    return Fact(i,s,k,v,obj,confirmed=kw.pop("confirmed",True),**kw)
def q(s,k,obj="",**kw):
    return Request(s,k,obj,resolved=kw.pop("resolved",True),**kw)

class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.store=EvidenceStore([
            f("1","self/sister/older","name","هدى"),
            f("2","self/sister/younger","name","درة"),
            f("3","self/friend","name","آدم"),
            f("4","self/friend/mother","name","سعاد"),
            f("5","self","interest","التصوير"),
            f("6","self","interest","السباحة"),
            f("7","self","interest","الضوضاء",polarity="negative"),
            f("8","self","appointment","2027-01-02T09:00","dentist",active=False),
            f("9","self","appointment","2027-01-03T09:00","dentist"),
            f("10","self","appointment","2027-01-04T11:00","team"),
            f("11","self","address","حي أ",confirmed=False),
            f("12","self","color","أزرق"),
            f("13","self","color","أحمر"),
            f("14","self/brother","name","أمين"),
            f("15","self","number","123","locker"),
            f("16","self","interest","التصوير"),
            f("17","self","language","إسبانية",polarity="negative"),
            f("18","self","language","إسبانية"),
        ],collection_fields={"interest"})
    def check(self,request,status,values=()):
        r=self.store.recall(request)
        self.assertEqual(r.status,status)
        self.assertEqual(set(x.value for x in r.facts),set(values))
    def test_older(self): self.check(q("self/sister/older","name"),"verified_evidence",["هدى"])
    def test_younger(self): self.check(q("self/sister/younger","name"),"verified_evidence",["درة"])
    def test_ambiguous_sister(self): self.check(q("self/sister","name",resolved=False),"unresolved_request")
    def test_friend(self): self.check(q("self/friend","name"),"verified_evidence",["آدم"])
    def test_friend_mother(self): self.check(q("self/friend/mother","name"),"verified_evidence",["سعاد"])
    def test_unknown_relation(self): self.check(q("self/friend/father","name"),"no_evidence")
    def test_interests(self): self.check(q("self","interest"),"verified_evidence",["التصوير","السباحة"])
    def test_negative_interest(self): self.check(q("self","interest",polarity="negative"),"verified_evidence",["الضوضاء"])
    def test_updated_appointment(self): self.check(q("self","appointment","dentist"),"verified_evidence",["2027-01-03T09:00"])
    def test_other_appointment(self): self.check(q("self","appointment","team"),"verified_evidence",["2027-01-04T11:00"])
    def test_no_object(self): self.check(q("self","appointment"),"no_evidence")
    def test_missing_object(self): self.check(q("self","appointment","doctor"),"no_evidence")
    def test_unconfirmed(self): self.check(q("self","address"),"no_evidence")
    def test_conflict(self): self.check(q("self","color"),"conflict")
    def test_wrong_field(self): self.check(q("self/brother","address"),"no_evidence")
    def test_number(self): self.check(q("self","number","locker"),"verified_evidence",["123"])
    def test_unknown_number(self): self.check(q("self","number","phone"),"no_evidence")
    def test_unresolved(self): self.check(q("self","name",resolved=False),"unresolved_request")
    def test_empty_subject(self): self.check(q("","name"),"unresolved_request")
    def test_polarity_conflict(self): self.check(q("self","language"),"conflict")
    def test_negative_polarity_conflict(self): self.check(q("self","language",polarity="negative"),"conflict")
    def test_duplicate_ids(self):
        with self.assertRaises(ValueError): EvidenceStore([f("x","s","k","a"),f("x","s","k","b")])
if __name__=="__main__": unittest.main(verbosity=2)
